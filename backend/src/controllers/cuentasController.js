const db = require('../config/database');

/**
 * Obtener cuentas (con filtros)
 * GET /api/cuentas
 */
const getCuentas = async (req, res) => {
    try {
        const { estado, mesa_id, fecha } = req.query;

        let query = `
            SELECT c.*, m.numero as mesa_numero, m.nombre as mesa_nombre,
                   u1.nombre as mesero_nombre, u2.nombre as cajero_nombre
            FROM cuentas c
            JOIN mesas m ON m.id = c.mesa_id
            LEFT JOIN usuarios u1 ON u1.id = c.mesero_id
            LEFT JOIN usuarios u2 ON u2.id = c.cajero_id
            WHERE 1=1
        `;
        const params = [];

        if (estado) {
            query += ' AND c.estado = ?';
            params.push(estado);
        }
        if (mesa_id) {
            query += ' AND c.mesa_id = ?';
            params.push(mesa_id);
        }
        if (fecha) {
            query += ' AND DATE(c.abierta_at) = ?';
            params.push(fecha);
        }

        query += ' ORDER BY c.abierta_at DESC';

        const [cuentas] = await db.execute(query, params);

        res.json({
            success: true,
            data: cuentas
        });

    } catch (error) {
        console.error('Error obteniendo cuentas:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Obtener cuenta por ID con detalles completos
 * GET /api/cuentas/:id
 */
const getCuentaById = async (req, res) => {
    try {
        const { id } = req.params;

        const [cuentas] = await db.execute(`
            SELECT c.*, m.numero as mesa_numero, m.nombre as mesa_nombre,
                   u1.nombre as mesero_nombre, u2.nombre as cajero_nombre
            FROM cuentas c
            JOIN mesas m ON m.id = c.mesa_id
            LEFT JOIN usuarios u1 ON u1.id = c.mesero_id
            LEFT JOIN usuarios u2 ON u2.id = c.cajero_id
            WHERE c.id = ?
        `, [id]);

        if (cuentas.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Cuenta no encontrada.'
            });
        }

        // Obtener todos los pedidos con detalles
        const [pedidos] = await db.execute(`
            SELECT p.id, p.numero_pedido, p.estado, p.destino, p.created_at
            FROM pedidos p
            WHERE p.cuenta_id = ?
            ORDER BY p.created_at ASC
        `, [id]);

        // Obtener items de cada pedido
        for (let pedido of pedidos) {
            const [items] = await db.execute(`
                SELECT dp.*, pr.nombre as producto, pr.codigo
                FROM detalle_pedidos dp
                JOIN productos pr ON pr.id = dp.producto_id
                WHERE dp.pedido_id = ?
            `, [pedido.id]);
            pedido.items = items;
        }

        // Calcular resumen
        const [resumen] = await db.execute(`
            SELECT 
                COUNT(DISTINCT p.id) as total_pedidos,
                COUNT(dp.id) as total_items,
                SUM(CASE WHEN dp.estado != 'cancelado' THEN dp.cantidad ELSE 0 END) as total_productos
            FROM pedidos p
            LEFT JOIN detalle_pedidos dp ON dp.pedido_id = p.id
            WHERE p.cuenta_id = ?
        `, [id]);

        res.json({
            success: true,
            data: {
                ...cuentas[0],
                pedidos,
                resumen: resumen[0]
            }
        });

    } catch (error) {
        console.error('Error obteniendo cuenta:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Abrir cuenta (crear nueva cuenta para una mesa)
 * POST /api/cuentas
 */
const abrirCuenta = async (req, res) => {
    const connection = await db.getConnection();
    
    try {
        await connection.beginTransaction();

        const { mesa_id, clientes, notas } = req.body;

        // Verificar que la mesa existe y está disponible
        const [mesas] = await connection.execute(
            'SELECT id, estado FROM mesas WHERE id = ? AND activa = TRUE',
            [mesa_id]
        );

        if (mesas.length === 0) {
            await connection.rollback();
            return res.status(404).json({
                success: false,
                message: 'Mesa no encontrada.'
            });
        }

        // Verificar que no tenga cuenta abierta
        const [cuentasAbiertas] = await connection.execute(
            'SELECT id FROM cuentas WHERE mesa_id = ? AND estado = "abierta"',
            [mesa_id]
        );

        if (cuentasAbiertas.length > 0) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: 'La mesa ya tiene una cuenta abierta.'
            });
        }

        // Generar número de cuenta
        const [maxCuenta] = await connection.execute(
            'SELECT MAX(id) as max_id FROM cuentas'
        );
        const numeroCuenta = `CNT-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String((maxCuenta[0].max_id || 0) + 1).padStart(4, '0')}`;

        // Crear cuenta
        const [result] = await connection.execute(
            `INSERT INTO cuentas (mesa_id, numero_cuenta, mesero_id, clientes, notas)
             VALUES (?, ?, ?, ?, ?)`,
            [mesa_id, numeroCuenta, req.user.id, clientes || 1, notas || null]
        );

        // Actualizar estado de mesa
        await connection.execute(
            'UPDATE mesas SET estado = "ocupada", mesero_id = ? WHERE id = ?',
            [req.user.id, mesa_id]
        );

        // Registrar actividad
        await connection.execute(
            `INSERT INTO historial_actividad (usuario_id, accion, entidad, entidad_id, detalles)
             VALUES (?, 'abrir_cuenta', 'cuentas', ?, ?)`,
            [req.user.id, result.insertId, JSON.stringify({ mesa_id, numero_cuenta: numeroCuenta })]
        );

        await connection.commit();

        res.status(201).json({
            success: true,
            message: 'Cuenta abierta correctamente.',
            data: {
                id: result.insertId,
                numero_cuenta: numeroCuenta
            }
        });

    } catch (error) {
        await connection.rollback();
        console.error('Error abriendo cuenta:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    } finally {
        connection.release();
    }
};

/**
 * Cerrar cuenta (preparar para cobro)
 * PATCH /api/cuentas/:id/cerrar
 */
const cerrarCuenta = async (req, res) => {
    try {
        const { id } = req.params;
        const { propina, descuento } = req.body;

        // Verificar cuenta
        const [cuentas] = await db.execute(
            'SELECT * FROM cuentas WHERE id = ? AND estado = "abierta"',
            [id]
        );

        if (cuentas.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Cuenta no encontrada o ya cerrada.'
            });
        }

        // Verificar que no hay pedidos pendientes
        const [pedidosPendientes] = await db.execute(
            'SELECT id FROM pedidos WHERE cuenta_id = ? AND estado IN ("pendiente", "en_preparacion")',
            [id]
        );

        if (pedidosPendientes.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Hay pedidos pendientes. Espera a que se completen.'
            });
        }

        // Actualizar propina y descuento si se proporcionan
        if (propina !== undefined || descuento !== undefined) {
            await db.execute(
                'UPDATE cuentas SET propina = COALESCE(?, propina), descuento = COALESCE(?, descuento) WHERE id = ?',
                [propina, descuento, id]
            );
        }

        // Recalcular total
        await db.execute('CALL calcular_total_cuenta(?)', [id]);

        // Marcar como cerrada
        await db.execute(
            'UPDATE cuentas SET estado = "cerrada" WHERE id = ?',
            [id]
        );

        // Actualizar estado de mesa
        await db.execute(
            'UPDATE mesas SET estado = "cerrada" WHERE id = ?',
            [cuentas[0].mesa_id]
        );

        // Obtener cuenta actualizada
        const [cuentaActualizada] = await db.execute(
            'SELECT * FROM cuentas WHERE id = ?',
            [id]
        );

        res.json({
            success: true,
            message: 'Cuenta cerrada. Lista para cobro.',
            data: cuentaActualizada[0]
        });

    } catch (error) {
        console.error('Error cerrando cuenta:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Registrar pago de cuenta
 * PATCH /api/cuentas/:id/pagar
 */
const pagarCuenta = async (req, res) => {
    const connection = await db.getConnection();
    
    try {
        await connection.beginTransaction();

        const { id } = req.params;
        const { metodo_pago, pago_efectivo, pago_tarjeta } = req.body;

        // Verificar cuenta
        const [cuentas] = await connection.execute(
            'SELECT * FROM cuentas WHERE id = ? AND estado IN ("abierta", "cerrada")',
            [id]
        );

        if (cuentas.length === 0) {
            await connection.rollback();
            return res.status(404).json({
                success: false,
                message: 'Cuenta no encontrada o ya pagada.'
            });
        }

        const cuenta = cuentas[0];

        // Validar montos
        const totalPago = (pago_efectivo || 0) + (pago_tarjeta || 0);
        if (totalPago < cuenta.total) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: `El pago (${totalPago}) es menor al total (${cuenta.total}).`
            });
        }

        // Actualizar cuenta
        await connection.execute(
            `UPDATE cuentas SET 
                estado = "pagada",
                metodo_pago = ?,
                pago_efectivo = ?,
                pago_tarjeta = ?,
                cajero_id = ?,
                cerrada_at = NOW()
             WHERE id = ?`,
            [metodo_pago, pago_efectivo || 0, pago_tarjeta || 0, req.user.id, id]
        );

        // Liberar mesa
        await connection.execute(
            'UPDATE mesas SET estado = "libre", mesero_id = NULL WHERE id = ?',
            [cuenta.mesa_id]
        );

        // Registrar actividad
        await connection.execute(
            `INSERT INTO historial_actividad (usuario_id, accion, entidad, entidad_id, detalles)
             VALUES (?, 'pagar_cuenta', 'cuentas', ?, ?)`,
            [req.user.id, id, JSON.stringify({ metodo_pago, total: cuenta.total })]
        );

        await connection.commit();

        const cambio = totalPago - cuenta.total;

        res.json({
            success: true,
            message: 'Pago registrado correctamente.',
            data: {
                total: cuenta.total,
                pagado: totalPago,
                cambio: cambio > 0 ? cambio : 0
            }
        });

    } catch (error) {
        await connection.rollback();
        console.error('Error procesando pago:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    } finally {
        connection.release();
    }
};

/**
 * Cancelar cuenta
 * DELETE /api/cuentas/:id
 */
const cancelarCuenta = async (req, res) => {
    const connection = await db.getConnection();
    
    try {
        await connection.beginTransaction();

        const { id } = req.params;
        const { motivo } = req.body;

        // Verificar cuenta
        const [cuentas] = await connection.execute(
            'SELECT * FROM cuentas WHERE id = ? AND estado IN ("abierta", "cerrada")',
            [id]
        );

        if (cuentas.length === 0) {
            await connection.rollback();
            return res.status(404).json({
                success: false,
                message: 'Cuenta no encontrada o ya procesada.'
            });
        }

        const cuenta = cuentas[0];

        // Devolver inventario de todos los items no cancelados
        const [items] = await connection.execute(`
            SELECT dp.producto_id, dp.cantidad
            FROM pedidos p
            JOIN detalle_pedidos dp ON dp.pedido_id = p.id
            WHERE p.cuenta_id = ? AND dp.estado != 'cancelado'
        `, [id]);

        for (let item of items) {
            const [inventario] = await connection.execute(
                'SELECT stock_actual FROM inventario WHERE producto_id = ?',
                [item.producto_id]
            );

            if (inventario.length > 0) {
                await connection.execute(
                    'UPDATE inventario SET stock_actual = stock_actual + ? WHERE producto_id = ?',
                    [item.cantidad, item.producto_id]
                );

                await connection.execute(
                    `INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, motivo, usuario_id, referencia_id)
                     VALUES (?, 'ajuste', ?, ?, ?, ?)`,
                    [item.producto_id, item.cantidad, `Cancelación de cuenta: ${motivo || 'Sin motivo'}`, req.user.id, id]
                );
            }
        }

        // Cancelar pedidos
        await connection.execute(
            'UPDATE pedidos SET estado = "cancelado" WHERE cuenta_id = ?',
            [id]
        );
        await connection.execute(
            'UPDATE detalle_pedidos SET estado = "cancelado" WHERE pedido_id IN (SELECT id FROM pedidos WHERE cuenta_id = ?)',
            [id]
        );

        // Cancelar cuenta
        await connection.execute(
            'UPDATE cuentas SET estado = "cancelada", notas = CONCAT(COALESCE(notas, ""), " | Cancelada: ", ?) WHERE id = ?',
            [motivo || 'Sin motivo', id]
        );

        // Liberar mesa
        await connection.execute(
            'UPDATE mesas SET estado = "libre", mesero_id = NULL WHERE id = ?',
            [cuenta.mesa_id]
        );

        // Registrar actividad
        await connection.execute(
            `INSERT INTO historial_actividad (usuario_id, accion, entidad, entidad_id, detalles)
             VALUES (?, 'cancelar_cuenta', 'cuentas', ?, ?)`,
            [req.user.id, id, JSON.stringify({ motivo })]
        );

        await connection.commit();

        res.json({
            success: true,
            message: 'Cuenta cancelada correctamente.'
        });

    } catch (error) {
        await connection.rollback();
        console.error('Error cancelando cuenta:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    } finally {
        connection.release();
    }
};

module.exports = {
    getCuentas,
    getCuentaById,
    abrirCuenta,
    cerrarCuenta,
    pagarCuenta,
    cancelarCuenta
};

const db = require('../config/database');

/**
 * Obtener pedidos (con filtros)
 * GET /api/pedidos
 */
const getPedidos = async (req, res) => {
    try {
        const { estado, destino, mesa_id, cuenta_id } = req.query;

        let query = `
            SELECT p.*, m.numero as mesa_numero, m.nombre as mesa_nombre,
                   u.nombre as mesero_nombre, c.numero_cuenta
            FROM pedidos p
            JOIN mesas m ON m.id = p.mesa_id
            JOIN usuarios u ON u.id = p.mesero_id
            JOIN cuentas c ON c.id = p.cuenta_id
            WHERE 1=1
        `;
        const params = [];

        if (estado) {
            query += ' AND p.estado = ?';
            params.push(estado);
        }
        if (destino) {
            query += ' AND p.destino = ?';
            params.push(destino);
        }
        if (mesa_id) {
            query += ' AND p.mesa_id = ?';
            params.push(mesa_id);
        }
        if (cuenta_id) {
            query += ' AND p.cuenta_id = ?';
            params.push(cuenta_id);
        }

        query += ' ORDER BY p.prioridad DESC, p.created_at ASC';

        const [pedidos] = await db.execute(query, params);

        res.json({
            success: true,
            data: pedidos
        });

    } catch (error) {
        console.error('Error obteniendo pedidos:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Obtener pedidos pendientes para cocina o barra
 * GET /api/pedidos/pendientes/:destino
 */
const getPedidosPendientes = async (req, res) => {
    try {
        const { destino } = req.params;

        const [pedidos] = await db.execute(`
            SELECT p.id, p.numero_pedido, p.estado, p.prioridad, p.notas as notas_pedido,
                   p.created_at, 
                   TIMESTAMPDIFF(MINUTE, p.created_at, NOW()) as minutos_espera,
                   m.numero as mesa_numero, m.nombre as mesa_nombre,
                   u.nombre as mesero
            FROM pedidos p
            JOIN mesas m ON m.id = p.mesa_id
            JOIN usuarios u ON u.id = p.mesero_id
            WHERE p.destino = ? AND p.estado IN ('pendiente', 'en_preparacion')
            ORDER BY p.prioridad DESC, p.created_at ASC
        `, [destino]);

        // Obtener detalle de cada pedido
        for (let pedido of pedidos) {
            const [detalles] = await db.execute(`
                SELECT dp.id, dp.cantidad, dp.notas, dp.estado,
                       pr.nombre as producto, pr.codigo
                FROM detalle_pedidos dp
                JOIN productos pr ON pr.id = dp.producto_id
                WHERE dp.pedido_id = ? AND dp.estado != 'cancelado'
            `, [pedido.id]);
            pedido.items = detalles;
        }

        res.json({
            success: true,
            data: pedidos
        });

    } catch (error) {
        console.error('Error obteniendo pedidos pendientes:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Obtener pedido por ID con detalles
 * GET /api/pedidos/:id
 */
const getPedidoById = async (req, res) => {
    try {
        const { id } = req.params;

        const [pedidos] = await db.execute(`
            SELECT p.*, m.numero as mesa_numero, m.nombre as mesa_nombre,
                   u.nombre as mesero_nombre, c.numero_cuenta
            FROM pedidos p
            JOIN mesas m ON m.id = p.mesa_id
            JOIN usuarios u ON u.id = p.mesero_id
            JOIN cuentas c ON c.id = p.cuenta_id
            WHERE p.id = ?
        `, [id]);

        if (pedidos.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Pedido no encontrado.'
            });
        }

        // Obtener detalles
        const [detalles] = await db.execute(`
            SELECT dp.*, pr.nombre as producto, pr.codigo, pr.precio as precio_actual
            FROM detalle_pedidos dp
            JOIN productos pr ON pr.id = dp.producto_id
            WHERE dp.pedido_id = ?
        `, [id]);

        res.json({
            success: true,
            data: {
                ...pedidos[0],
                detalles
            }
        });

    } catch (error) {
        console.error('Error obteniendo pedido:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Crear nuevo pedido
 * POST /api/pedidos
 */
const createPedido = async (req, res) => {
    const connection = await db.getConnection();
    
    try {
        await connection.beginTransaction();

        const { cuenta_id, items, notas, prioridad } = req.body;

        // Verificar cuenta y obtener mesa
        const [cuentas] = await connection.execute(
            'SELECT id, mesa_id FROM cuentas WHERE id = ? AND estado = "abierta"',
            [cuenta_id]
        );

        if (cuentas.length === 0) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: 'Cuenta no encontrada o ya cerrada.'
            });
        }

        const mesa_id = cuentas[0].mesa_id;

        // Determinar destino basado en productos
        let destinos = new Set();
        for (let item of items) {
            const [productos] = await connection.execute(
                'SELECT preparacion_en FROM productos WHERE id = ?',
                [item.producto_id]
            );
            if (productos.length > 0) {
                destinos.add(productos[0].preparacion_en);
            }
        }

        // Si hay mezcla, crear pedidos separados
        const destinosArray = Array.from(destinos);

        for (let destino of destinosArray) {
            // Generar número de pedido
            const [maxPedido] = await connection.execute(
                'SELECT MAX(id) as max_id FROM pedidos'
            );
            const numeroPedido = `PED-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String((maxPedido[0].max_id || 0) + 1).padStart(4, '0')}`;

            // Crear pedido
            const [pedidoResult] = await connection.execute(
                `INSERT INTO pedidos (cuenta_id, mesa_id, numero_pedido, destino, prioridad, mesero_id, notas)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [cuenta_id, mesa_id, numeroPedido, destino, prioridad || 'normal', req.user.id, notas || null]
            );

            const pedidoId = pedidoResult.insertId;

            // Agregar items de este destino
            for (let item of items) {
                const [productos] = await connection.execute(
                    'SELECT id, precio, preparacion_en FROM productos WHERE id = ? AND disponible = TRUE',
                    [item.producto_id]
                );

                if (productos.length === 0) continue;
                if (productos[0].preparacion_en !== destino) continue;

                const precio = productos[0].precio;
                const subtotal = precio * item.cantidad;

                await connection.execute(
                    `INSERT INTO detalle_pedidos (pedido_id, producto_id, cantidad, precio_unitario, subtotal, notas)
                     VALUES (?, ?, ?, ?, ?, ?)`,
                    [pedidoId, item.producto_id, item.cantidad, precio, subtotal, item.notas || null]
                );

                // Actualizar inventario
                const [inventario] = await connection.execute(
                    'SELECT stock_actual FROM inventario WHERE producto_id = ?',
                    [item.producto_id]
                );

                if (inventario.length > 0) {
                    const stockAnterior = inventario[0].stock_actual;
                    const stockNuevo = stockAnterior - item.cantidad;

                    await connection.execute(
                        'UPDATE inventario SET stock_actual = ? WHERE producto_id = ?',
                        [stockNuevo, item.producto_id]
                    );

                    await connection.execute(
                        `INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo, usuario_id, referencia_id)
                         VALUES (?, 'venta', ?, ?, ?, 'Venta por pedido', ?, ?)`,
                        [item.producto_id, item.cantidad, stockAnterior, stockNuevo, req.user.id, pedidoId]
                    );
                }
            }
        }

        // Actualizar estado de mesa
        await connection.execute(
            'UPDATE mesas SET estado = "en_consumo" WHERE id = ?',
            [mesa_id]
        );

        // Recalcular total de cuenta
        await connection.execute('CALL calcular_total_cuenta(?)', [cuenta_id]);

        await connection.commit();

        res.status(201).json({
            success: true,
            message: 'Pedido creado correctamente.'
        });

    } catch (error) {
        await connection.rollback();
        console.error('Error creando pedido:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    } finally {
        connection.release();
    }
};

/**
 * Actualizar estado de pedido
 * PATCH /api/pedidos/:id/estado
 */
const updateEstadoPedido = async (req, res) => {
    try {
        const { id } = req.params;
        const { estado } = req.body;

        const estadosValidos = ['pendiente', 'en_preparacion', 'listo', 'entregado', 'cancelado'];
        
        if (!estadosValidos.includes(estado)) {
            return res.status(400).json({
                success: false,
                message: 'Estado no válido.'
            });
        }

        let updateQuery = 'UPDATE pedidos SET estado = ?';
        const params = [estado];

        if (estado === 'en_preparacion') {
            updateQuery += ', preparacion_inicio = NOW(), preparado_por = ?';
            params.push(req.user.id);
        } else if (estado === 'listo') {
            updateQuery += ', preparacion_fin = NOW()';
        } else if (estado === 'entregado') {
            updateQuery += ', entregado_at = NOW()';
        }

        updateQuery += ' WHERE id = ?';
        params.push(id);

        await db.execute(updateQuery, params);

        // Actualizar estado de items
        if (estado !== 'cancelado') {
            let itemEstado = estado;
            if (estado === 'en_preparacion') itemEstado = 'preparando';
            
            await db.execute(
                'UPDATE detalle_pedidos SET estado = ? WHERE pedido_id = ? AND estado != "cancelado"',
                [itemEstado, id]
            );
        }

        // Registrar actividad
        await db.execute(
            `INSERT INTO historial_actividad (usuario_id, accion, entidad, entidad_id, detalles)
             VALUES (?, 'cambiar_estado', 'pedidos', ?, ?)`,
            [req.user.id, id, JSON.stringify({ estado })]
        );

        res.json({
            success: true,
            message: `Pedido marcado como ${estado}.`
        });

    } catch (error) {
        console.error('Error actualizando estado:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Cancelar item de pedido
 * PATCH /api/pedidos/:id/items/:itemId/cancelar
 */
const cancelarItem = async (req, res) => {
    const connection = await db.getConnection();
    
    try {
        await connection.beginTransaction();

        const { id, itemId } = req.params;
        const { motivo } = req.body;

        // Obtener item
        const [items] = await connection.execute(
            'SELECT * FROM detalle_pedidos WHERE id = ? AND pedido_id = ?',
            [itemId, id]
        );

        if (items.length === 0) {
            await connection.rollback();
            return res.status(404).json({
                success: false,
                message: 'Item no encontrado.'
            });
        }

        const item = items[0];

        if (item.estado === 'entregado') {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: 'No se puede cancelar un item ya entregado.'
            });
        }

        // Cancelar item
        await connection.execute(
            'UPDATE detalle_pedidos SET estado = "cancelado", notas = CONCAT(COALESCE(notas, ""), " | Cancelado: ", ?) WHERE id = ?',
            [motivo || 'Sin motivo', itemId]
        );

        // Devolver inventario
        const [inventario] = await connection.execute(
            'SELECT stock_actual FROM inventario WHERE producto_id = ?',
            [item.producto_id]
        );

        if (inventario.length > 0) {
            const stockAnterior = inventario[0].stock_actual;
            const stockNuevo = stockAnterior + item.cantidad;

            await connection.execute(
                'UPDATE inventario SET stock_actual = ? WHERE producto_id = ?',
                [stockNuevo, item.producto_id]
            );

            await connection.execute(
                `INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo, usuario_id, referencia_id)
                 VALUES (?, 'ajuste', ?, ?, ?, ?, ?, ?)`,
                [item.producto_id, item.cantidad, stockAnterior, stockNuevo, `Cancelación: ${motivo || 'Sin motivo'}`, req.user.id, id]
            );
        }

        // Obtener cuenta y recalcular
        const [pedido] = await connection.execute(
            'SELECT cuenta_id FROM pedidos WHERE id = ?',
            [id]
        );

        if (pedido.length > 0) {
            await connection.execute('CALL calcular_total_cuenta(?)', [pedido[0].cuenta_id]);
        }

        await connection.commit();

        res.json({
            success: true,
            message: 'Item cancelado correctamente.'
        });

    } catch (error) {
        await connection.rollback();
        console.error('Error cancelando item:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    } finally {
        connection.release();
    }
};

module.exports = {
    getPedidos,
    getPedidosPendientes,
    getPedidoById,
    createPedido,
    updateEstadoPedido,
    cancelarItem
};

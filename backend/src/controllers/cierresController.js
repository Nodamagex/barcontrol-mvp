const db = require('../config/database');

/**
 * Obtener resumen del día actual
 * GET /api/cierres/resumen-dia
 */
const getResumenDia = async (req, res) => {
    try {
        const fecha = req.query.fecha || new Date().toISOString().slice(0, 10);

        // Ventas del día
        const [ventas] = await db.execute(`
            SELECT 
                COUNT(id) as total_cuentas,
                COALESCE(SUM(total), 0) as total_ventas,
                COALESCE(SUM(pago_efectivo), 0) as total_efectivo,
                COALESCE(SUM(pago_tarjeta), 0) as total_tarjeta,
                COALESCE(SUM(propina), 0) as total_propinas,
                COALESCE(AVG(total), 0) as ticket_promedio
            FROM cuentas
            WHERE estado = 'pagada' AND DATE(cerrada_at) = ?
        `, [fecha]);

        // Cuentas abiertas
        const [cuentasAbiertas] = await db.execute(`
            SELECT COUNT(id) as total, COALESCE(SUM(total), 0) as monto
            FROM cuentas WHERE estado IN ('abierta', 'cerrada')
        `);

        // Pedidos del día
        const [pedidos] = await db.execute(`
            SELECT 
                COUNT(id) as total,
                SUM(CASE WHEN estado = 'entregado' THEN 1 ELSE 0 END) as entregados,
                SUM(CASE WHEN estado = 'cancelado' THEN 1 ELSE 0 END) as cancelados,
                SUM(CASE WHEN estado IN ('pendiente', 'en_preparacion', 'listo') THEN 1 ELSE 0 END) as en_proceso
            FROM pedidos WHERE DATE(created_at) = ?
        `, [fecha]);

        // Productos más vendidos
        const [topProductos] = await db.execute(`
            SELECT p.nombre, SUM(dp.cantidad) as cantidad, SUM(dp.subtotal) as total
            FROM detalle_pedidos dp
            JOIN pedidos ped ON ped.id = dp.pedido_id
            JOIN productos p ON p.id = dp.producto_id
            WHERE DATE(dp.created_at) = ? AND dp.estado != 'cancelado'
            GROUP BY dp.producto_id
            ORDER BY cantidad DESC
            LIMIT 5
        `, [fecha]);

        // Alertas de stock
        const [alertasStock] = await db.execute(`
            SELECT COUNT(*) as total FROM inventario 
            WHERE stock_actual <= stock_minimo
        `);

        res.json({
            success: true,
            data: {
                fecha,
                ventas: ventas[0],
                cuentas_abiertas: cuentasAbiertas[0],
                pedidos: pedidos[0],
                top_productos: topProductos,
                alertas_stock: alertasStock[0].total
            }
        });

    } catch (error) {
        console.error('Error obteniendo resumen:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Obtener listado de cierres
 * GET /api/cierres
 */
const getCierres = async (req, res) => {
    try {
        const { tipo, fecha_inicio, fecha_fin } = req.query;

        let query = `
            SELECT c.*, u1.nombre as usuario_nombre, u2.nombre as revisor_nombre
            FROM cierres c
            JOIN usuarios u1 ON u1.id = c.usuario_id
            LEFT JOIN usuarios u2 ON u2.id = c.revisado_por
            WHERE 1=1
        `;
        const params = [];

        if (tipo) {
            query += ' AND c.tipo = ?';
            params.push(tipo);
        }
        if (fecha_inicio) {
            query += ' AND c.fecha >= ?';
            params.push(fecha_inicio);
        }
        if (fecha_fin) {
            query += ' AND c.fecha <= ?';
            params.push(fecha_fin);
        }

        query += ' ORDER BY c.fecha DESC, c.created_at DESC';

        const [cierres] = await db.execute(query, params);

        res.json({
            success: true,
            data: cierres
        });

    } catch (error) {
        console.error('Error obteniendo cierres:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Crear cierre de caja
 * POST /api/cierres/caja
 */
const crearCierreCaja = async (req, res) => {
    const connection = await db.getConnection();
    
    try {
        await connection.beginTransaction();

        const { efectivo_caja, turno, notas } = req.body;
        const fecha = new Date().toISOString().slice(0, 10);

        // Verificar que no exista cierre para esta fecha y turno
        const [existente] = await connection.execute(
            'SELECT id FROM cierres WHERE fecha = ? AND turno = ? AND tipo = "caja"',
            [fecha, turno || 'completo']
        );

        if (existente.length > 0) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: 'Ya existe un cierre de caja para esta fecha y turno.'
            });
        }

        // Verificar que no haya cuentas abiertas
        const [cuentasAbiertas] = await connection.execute(
            'SELECT COUNT(id) as total FROM cuentas WHERE estado IN ("abierta", "cerrada")'
        );

        if (cuentasAbiertas[0].total > 0) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: `Hay ${cuentasAbiertas[0].total} cuenta(s) sin cerrar. Cierra todas las cuentas primero.`
            });
        }

        // Calcular totales del día
        const [ventas] = await connection.execute(`
            SELECT 
                COUNT(id) as cuentas_cerradas,
                COALESCE(SUM(total), 0) as total_ventas,
                COALESCE(SUM(pago_efectivo), 0) as total_efectivo,
                COALESCE(SUM(pago_tarjeta), 0) as total_tarjeta
            FROM cuentas
            WHERE estado = 'pagada' AND DATE(cerrada_at) = ?
        `, [fecha]);

        const [pedidosTotales] = await connection.execute(
            'SELECT COUNT(id) as total FROM pedidos WHERE DATE(created_at) = ?',
            [fecha]
        );

        const totalVentas = ventas[0].total_ventas;
        const totalEfectivo = ventas[0].total_efectivo;
        const totalTarjeta = ventas[0].total_tarjeta;
        const diferencia = efectivo_caja - totalEfectivo;

        // Crear cierre
        const [result] = await connection.execute(
            `INSERT INTO cierres 
             (fecha, tipo, turno, total_ventas, total_efectivo, total_tarjeta, 
              efectivo_caja, diferencia, cuentas_cerradas, pedidos_totales, 
              estado, usuario_id, notas, cerrado_at)
             VALUES (?, 'caja', ?, ?, ?, ?, ?, ?, ?, ?, 'cerrado', ?, ?, NOW())`,
            [fecha, turno || 'completo', totalVentas, totalEfectivo, totalTarjeta,
             efectivo_caja, diferencia, ventas[0].cuentas_cerradas, 
             pedidosTotales[0].total, req.user.id, notas]
        );

        // Registrar actividad
        await connection.execute(
            `INSERT INTO historial_actividad (usuario_id, accion, entidad, entidad_id, detalles)
             VALUES (?, 'cierre_caja', 'cierres', ?, ?)`,
            [req.user.id, result.insertId, JSON.stringify({ 
                fecha, total_ventas: totalVentas, diferencia 
            })]
        );

        await connection.commit();

        res.status(201).json({
            success: true,
            message: 'Cierre de caja realizado correctamente.',
            data: {
                id: result.insertId,
                fecha,
                total_ventas: totalVentas,
                total_efectivo: totalEfectivo,
                total_tarjeta: totalTarjeta,
                efectivo_caja: efectivo_caja,
                diferencia,
                estado_diferencia: diferencia === 0 ? 'cuadrado' : (diferencia > 0 ? 'sobrante' : 'faltante')
            }
        });

    } catch (error) {
        await connection.rollback();
        console.error('Error creando cierre de caja:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    } finally {
        connection.release();
    }
};

/**
 * Crear cierre de inventario
 * POST /api/cierres/inventario
 */
const crearCierreInventario = async (req, res) => {
    const connection = await db.getConnection();
    
    try {
        await connection.beginTransaction();

        const { conteo_fisico, notas } = req.body; // Array de { producto_id, cantidad_fisica }
        const fecha = new Date().toISOString().slice(0, 10);

        // Verificar que no exista cierre de inventario para hoy
        const [existente] = await connection.execute(
            'SELECT id FROM cierres WHERE fecha = ? AND tipo = "inventario"',
            [fecha]
        );

        if (existente.length > 0) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: 'Ya existe un cierre de inventario para hoy.'
            });
        }

        // Crear cierre
        const [result] = await connection.execute(
            `INSERT INTO cierres (fecha, tipo, estado, usuario_id, notas, cerrado_at)
             VALUES (?, 'inventario', 'cerrado', ?, ?, NOW())`,
            [fecha, req.user.id, notas]
        );

        const cierreId = result.insertId;

        // Procesar conteo físico y registrar diferencias
        let diferencias = [];
        
        if (conteo_fisico && conteo_fisico.length > 0) {
            for (let item of conteo_fisico) {
                const [inventario] = await connection.execute(
                    'SELECT stock_actual FROM inventario WHERE producto_id = ?',
                    [item.producto_id]
                );

                if (inventario.length > 0) {
                    const stockSistema = inventario[0].stock_actual;
                    const diferencia = item.cantidad_fisica - stockSistema;

                    if (diferencia !== 0) {
                        diferencias.push({
                            producto_id: item.producto_id,
                            stock_sistema: stockSistema,
                            conteo_fisico: item.cantidad_fisica,
                            diferencia
                        });

                        // Ajustar inventario
                        await connection.execute(
                            'UPDATE inventario SET stock_actual = ? WHERE producto_id = ?',
                            [item.cantidad_fisica, item.producto_id]
                        );

                        // Registrar movimiento
                        await connection.execute(
                            `INSERT INTO movimientos_inventario 
                             (producto_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo, usuario_id, referencia_id)
                             VALUES (?, 'ajuste', ?, ?, ?, 'Ajuste por cierre de inventario', ?, ?)`,
                            [item.producto_id, Math.abs(diferencia), stockSistema, 
                             item.cantidad_fisica, req.user.id, cierreId]
                        );
                    }
                }
            }
        }

        // Registrar actividad
        await connection.execute(
            `INSERT INTO historial_actividad (usuario_id, accion, entidad, entidad_id, detalles)
             VALUES (?, 'cierre_inventario', 'cierres', ?, ?)`,
            [req.user.id, cierreId, JSON.stringify({ 
                fecha, productos_ajustados: diferencias.length 
            })]
        );

        await connection.commit();

        res.status(201).json({
            success: true,
            message: 'Cierre de inventario realizado correctamente.',
            data: {
                id: cierreId,
                fecha,
                productos_ajustados: diferencias.length,
                diferencias
            }
        });

    } catch (error) {
        await connection.rollback();
        console.error('Error creando cierre de inventario:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    } finally {
        connection.release();
    }
};

/**
 * Obtener detalle de un cierre
 * GET /api/cierres/:id
 */
const getCierreById = async (req, res) => {
    try {
        const { id } = req.params;

        const [cierres] = await db.execute(`
            SELECT c.*, u1.nombre as usuario_nombre, u2.nombre as revisor_nombre
            FROM cierres c
            JOIN usuarios u1 ON u1.id = c.usuario_id
            LEFT JOIN usuarios u2 ON u2.id = c.revisado_por
            WHERE c.id = ?
        `, [id]);

        if (cierres.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Cierre no encontrado.'
            });
        }

        const cierre = cierres[0];

        // Si es cierre de inventario, obtener movimientos relacionados
        if (cierre.tipo === 'inventario') {
            const [movimientos] = await db.execute(`
                SELECT m.*, p.nombre as producto, p.codigo
                FROM movimientos_inventario m
                JOIN productos p ON p.id = m.producto_id
                WHERE m.referencia_id = ? AND m.motivo LIKE '%cierre de inventario%'
            `, [id]);
            cierre.ajustes = movimientos;
        }

        // Si es cierre de caja, obtener cuentas del día
        if (cierre.tipo === 'caja') {
            const [cuentas] = await db.execute(`
                SELECT c.numero_cuenta, c.total, c.metodo_pago, c.pago_efectivo, c.pago_tarjeta,
                       m.numero as mesa_numero, u.nombre as mesero
                FROM cuentas c
                JOIN mesas m ON m.id = c.mesa_id
                LEFT JOIN usuarios u ON u.id = c.mesero_id
                WHERE c.estado = 'pagada' AND DATE(c.cerrada_at) = ?
                ORDER BY c.cerrada_at ASC
            `, [cierre.fecha]);
            cierre.cuentas = cuentas;
        }

        res.json({
            success: true,
            data: cierre
        });

    } catch (error) {
        console.error('Error obteniendo cierre:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Revisar/aprobar cierre (admin)
 * PATCH /api/cierres/:id/revisar
 */
const revisarCierre = async (req, res) => {
    try {
        const { id } = req.params;
        const { notas_revision } = req.body;

        await db.execute(
            `UPDATE cierres SET 
                estado = 'revisado',
                revisado_por = ?,
                notas = CONCAT(COALESCE(notas, ''), ' | Revisión: ', ?)
             WHERE id = ?`,
            [req.user.id, notas_revision || 'Aprobado', id]
        );

        res.json({
            success: true,
            message: 'Cierre revisado y aprobado.'
        });

    } catch (error) {
        console.error('Error revisando cierre:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

module.exports = {
    getResumenDia,
    getCierres,
    crearCierreCaja,
    crearCierreInventario,
    getCierreById,
    revisarCierre
};

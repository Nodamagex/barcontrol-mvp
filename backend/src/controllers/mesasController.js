const db = require('../config/database');

/**
 * Obtener todas las mesas con su estado actual
 * GET /api/mesas
 */
const getMesas = async (req, res) => {
    try {
        const { estado, ubicacion } = req.query;
        
        let query = `
            SELECT m.*, u.nombre as mesero_nombre, 
                   c.id as cuenta_id, c.total as cuenta_total
            FROM mesas m
            LEFT JOIN usuarios u ON u.id = m.mesero_id
            LEFT JOIN cuentas c ON c.mesa_id = m.id AND c.estado = 'abierta'
            WHERE m.activa = TRUE
        `;
        const params = [];

        if (estado) {
            query += ' AND m.estado = ?';
            params.push(estado);
        }

        if (ubicacion) {
            query += ' AND m.ubicacion = ?';
            params.push(ubicacion);
        }

        query += ' ORDER BY m.numero ASC';

        const [mesas] = await db.execute(query, params);

        res.json({
            success: true,
            data: mesas
        });

    } catch (error) {
        console.error('Error obteniendo mesas:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Obtener una mesa por ID
 * GET /api/mesas/:id
 */
const getMesaById = async (req, res) => {
    try {
        const { id } = req.params;

        const [mesas] = await db.execute(`
            SELECT m.*, u.nombre as mesero_nombre,
                   c.id as cuenta_id, c.estado as cuenta_estado, 
                   c.total as cuenta_total, c.subtotal, c.impuestos
            FROM mesas m
            LEFT JOIN usuarios u ON u.id = m.mesero_id
            LEFT JOIN cuentas c ON c.mesa_id = m.id AND c.estado IN ('abierta', 'cerrada')
            WHERE m.id = ?
        `, [id]);

        if (mesas.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Mesa no encontrada.'
            });
        }

        // Obtener pedidos activos de la mesa
        const [pedidos] = await db.execute(`
            SELECT p.id, p.numero_pedido, p.estado, p.created_at,
                   dp.producto_id, pr.nombre as producto, dp.cantidad, dp.subtotal, dp.notas
            FROM pedidos p
            JOIN cuentas c ON c.id = p.cuenta_id
            JOIN detalle_pedidos dp ON dp.pedido_id = p.id
            JOIN productos pr ON pr.id = dp.producto_id
            WHERE c.mesa_id = ? AND c.estado = 'abierta'
            ORDER BY p.created_at DESC
        `, [id]);

        res.json({
            success: true,
            data: {
                ...mesas[0],
                pedidos
            }
        });

    } catch (error) {
        console.error('Error obteniendo mesa:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Crear nueva mesa
 * POST /api/mesas
 */
const createMesa = async (req, res) => {
    try {
        const { numero, nombre, capacidad, ubicacion } = req.body;

        // Verificar que el número no exista
        const [existing] = await db.execute(
            'SELECT id FROM mesas WHERE numero = ?',
            [numero]
        );

        if (existing.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Ya existe una mesa con ese número.'
            });
        }

        const [result] = await db.execute(
            `INSERT INTO mesas (numero, nombre, capacidad, ubicacion) 
             VALUES (?, ?, ?, ?)`,
            [numero, nombre || `Mesa ${numero}`, capacidad || 4, ubicacion || 'interior']
        );

        // Registrar actividad
        await db.execute(
            `INSERT INTO historial_actividad (usuario_id, accion, entidad, entidad_id, detalles)
             VALUES (?, 'crear', 'mesas', ?, ?)`,
            [req.user.id, result.insertId, JSON.stringify({ numero })]
        );

        res.status(201).json({
            success: true,
            message: 'Mesa creada correctamente.',
            data: { id: result.insertId }
        });

    } catch (error) {
        console.error('Error creando mesa:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Actualizar mesa
 * PUT /api/mesas/:id
 */
const updateMesa = async (req, res) => {
    try {
        const { id } = req.params;
        const { numero, nombre, capacidad, ubicacion, activa } = req.body;

        // Verificar que la mesa exista
        const [existing] = await db.execute(
            'SELECT id FROM mesas WHERE id = ?',
            [id]
        );

        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Mesa no encontrada.'
            });
        }

        // Verificar número único si se cambia
        if (numero) {
            const [duplicate] = await db.execute(
                'SELECT id FROM mesas WHERE numero = ? AND id != ?',
                [numero, id]
            );
            if (duplicate.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Ya existe otra mesa con ese número.'
                });
            }
        }

        await db.execute(
            `UPDATE mesas SET 
                numero = COALESCE(?, numero),
                nombre = COALESCE(?, nombre),
                capacidad = COALESCE(?, capacidad),
                ubicacion = COALESCE(?, ubicacion),
                activa = COALESCE(?, activa)
             WHERE id = ?`,
            [numero, nombre, capacidad, ubicacion, activa, id]
        );

        res.json({
            success: true,
            message: 'Mesa actualizada correctamente.'
        });

    } catch (error) {
        console.error('Error actualizando mesa:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Cambiar estado de mesa
 * PATCH /api/mesas/:id/estado
 */
const cambiarEstadoMesa = async (req, res) => {
    try {
        const { id } = req.params;
        const { estado, mesero_id } = req.body;

        const estadosValidos = ['libre', 'ocupada', 'en_consumo', 'cerrada', 'reservada'];
        
        if (!estadosValidos.includes(estado)) {
            return res.status(400).json({
                success: false,
                message: 'Estado no válido.'
            });
        }

        await db.execute(
            `UPDATE mesas SET estado = ?, mesero_id = COALESCE(?, mesero_id) WHERE id = ?`,
            [estado, mesero_id || null, id]
        );

        // Registrar actividad
        await db.execute(
            `INSERT INTO historial_actividad (usuario_id, accion, entidad, entidad_id, detalles)
             VALUES (?, 'cambiar_estado', 'mesas', ?, ?)`,
            [req.user.id, id, JSON.stringify({ estado })]
        );

        res.json({
            success: true,
            message: 'Estado de mesa actualizado.'
        });

    } catch (error) {
        console.error('Error cambiando estado:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Asignar mesero a mesa
 * PATCH /api/mesas/:id/asignar
 */
const asignarMesero = async (req, res) => {
    try {
        const { id } = req.params;
        const { mesero_id } = req.body;

        // Verificar que el mesero exista y tenga rol de mesero
        const [mesero] = await db.execute(`
            SELECT u.id, u.nombre FROM usuarios u
            JOIN roles r ON r.id = u.rol_id
            WHERE u.id = ? AND u.activo = TRUE AND r.nombre = 'mesero'
        `, [mesero_id]);

        if (mesero.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Mesero no válido o inactivo.'
            });
        }

        await db.execute(
            'UPDATE mesas SET mesero_id = ? WHERE id = ?',
            [mesero_id, id]
        );

        res.json({
            success: true,
            message: `Mesa asignada a ${mesero[0].nombre}.`
        });

    } catch (error) {
        console.error('Error asignando mesero:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Liberar mesa
 * PATCH /api/mesas/:id/liberar
 */
const liberarMesa = async (req, res) => {
    try {
        const { id } = req.params;

        // Verificar que no tenga cuentas abiertas
        const [cuentas] = await db.execute(
            'SELECT id FROM cuentas WHERE mesa_id = ? AND estado = "abierta"',
            [id]
        );

        if (cuentas.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'La mesa tiene cuentas abiertas. Cierra la cuenta primero.'
            });
        }

        await db.execute(
            'UPDATE mesas SET estado = "libre", mesero_id = NULL WHERE id = ?',
            [id]
        );

        res.json({
            success: true,
            message: 'Mesa liberada correctamente.'
        });

    } catch (error) {
        console.error('Error liberando mesa:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

module.exports = {
    getMesas,
    getMesaById,
    createMesa,
    updateMesa,
    cambiarEstadoMesa,
    asignarMesero,
    liberarMesa
};

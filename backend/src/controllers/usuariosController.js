const bcrypt = require('bcryptjs');
const db = require('../config/database');

/**
 * Obtener todos los usuarios
 * GET /api/usuarios
 */
const getUsuarios = async (req, res) => {
    try {
        const { rol_id, activo } = req.query;

        let query = `
            SELECT u.id, u.nombre, u.email, u.telefono, u.activo, 
                   u.ultimo_acceso, u.created_at,
                   r.id as rol_id, r.nombre as rol
            FROM usuarios u
            JOIN roles r ON r.id = u.rol_id
            WHERE 1=1
        `;
        const params = [];

        if (rol_id) {
            query += ' AND u.rol_id = ?';
            params.push(rol_id);
        }
        if (activo !== undefined) {
            query += ' AND u.activo = ?';
            params.push(activo === 'true');
        }

        query += ' ORDER BY u.nombre ASC';

        const [usuarios] = await db.execute(query, params);

        res.json({
            success: true,
            data: usuarios
        });

    } catch (error) {
        console.error('Error obteniendo usuarios:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Obtener usuario por ID
 * GET /api/usuarios/:id
 */
const getUsuarioById = async (req, res) => {
    try {
        const { id } = req.params;

        const [usuarios] = await db.execute(`
            SELECT u.id, u.nombre, u.email, u.telefono, u.activo,
                   u.ultimo_acceso, u.created_at, u.updated_at,
                   r.id as rol_id, r.nombre as rol, r.permisos
            FROM usuarios u
            JOIN roles r ON r.id = u.rol_id
            WHERE u.id = ?
        `, [id]);

        if (usuarios.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Usuario no encontrado.'
            });
        }

        // Obtener historial de actividad reciente
        const [actividad] = await db.execute(`
            SELECT accion, entidad, entidad_id, created_at
            FROM historial_actividad
            WHERE usuario_id = ?
            ORDER BY created_at DESC
            LIMIT 20
        `, [id]);

        const usuario = usuarios[0];
        usuario.permisos = JSON.parse(usuario.permisos || '{}');
        usuario.actividad_reciente = actividad;

        res.json({
            success: true,
            data: usuario
        });

    } catch (error) {
        console.error('Error obteniendo usuario:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Crear nuevo usuario
 * POST /api/usuarios
 */
const createUsuario = async (req, res) => {
    try {
        const { nombre, email, password, telefono, rol_id } = req.body;

        // Verificar email único
        const [existing] = await db.execute(
            'SELECT id FROM usuarios WHERE email = ?',
            [email]
        );

        if (existing.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'El email ya está registrado.'
            });
        }

        // Verificar que el rol existe
        const [rol] = await db.execute(
            'SELECT id FROM roles WHERE id = ?',
            [rol_id]
        );

        if (rol.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Rol no válido.'
            });
        }

        // Hash de contraseña
        const hashedPassword = await bcrypt.hash(password, 10);

        // Crear usuario
        const [result] = await db.execute(
            `INSERT INTO usuarios (nombre, email, password, telefono, rol_id)
             VALUES (?, ?, ?, ?, ?)`,
            [nombre, email, hashedPassword, telefono, rol_id]
        );

        // Registrar actividad
        await db.execute(
            `INSERT INTO historial_actividad (usuario_id, accion, entidad, entidad_id, detalles)
             VALUES (?, 'crear_usuario', 'usuarios', ?, ?)`,
            [req.user.id, result.insertId, JSON.stringify({ email, rol_id })]
        );

        res.status(201).json({
            success: true,
            message: 'Usuario creado correctamente.',
            data: { id: result.insertId }
        });

    } catch (error) {
        console.error('Error creando usuario:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Actualizar usuario
 * PUT /api/usuarios/:id
 */
const updateUsuario = async (req, res) => {
    try {
        const { id } = req.params;
        const { nombre, email, telefono, rol_id, activo } = req.body;

        // Verificar que existe
        const [existing] = await db.execute(
            'SELECT id FROM usuarios WHERE id = ?',
            [id]
        );

        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Usuario no encontrado.'
            });
        }

        // Verificar email único si se cambia
        if (email) {
            const [duplicate] = await db.execute(
                'SELECT id FROM usuarios WHERE email = ? AND id != ?',
                [email, id]
            );
            if (duplicate.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: 'El email ya está en uso por otro usuario.'
                });
            }
        }

        await db.execute(
            `UPDATE usuarios SET 
                nombre = COALESCE(?, nombre),
                email = COALESCE(?, email),
                telefono = COALESCE(?, telefono),
                rol_id = COALESCE(?, rol_id),
                activo = COALESCE(?, activo)
             WHERE id = ?`,
            [nombre, email, telefono, rol_id, activo, id]
        );

        // Registrar actividad
        await db.execute(
            `INSERT INTO historial_actividad (usuario_id, accion, entidad, entidad_id)
             VALUES (?, 'actualizar_usuario', 'usuarios', ?)`,
            [req.user.id, id]
        );

        res.json({
            success: true,
            message: 'Usuario actualizado correctamente.'
        });

    } catch (error) {
        console.error('Error actualizando usuario:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Resetear contraseña de usuario (admin)
 * PATCH /api/usuarios/:id/reset-password
 */
const resetPassword = async (req, res) => {
    try {
        const { id } = req.params;
        const { new_password } = req.body;

        // Verificar que existe
        const [existing] = await db.execute(
            'SELECT id, nombre FROM usuarios WHERE id = ?',
            [id]
        );

        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Usuario no encontrado.'
            });
        }

        // Hash de nueva contraseña
        const hashedPassword = await bcrypt.hash(new_password, 10);

        await db.execute(
            'UPDATE usuarios SET password = ? WHERE id = ?',
            [hashedPassword, id]
        );

        // Registrar actividad
        await db.execute(
            `INSERT INTO historial_actividad (usuario_id, accion, entidad, entidad_id, detalles)
             VALUES (?, 'reset_password', 'usuarios', ?, ?)`,
            [req.user.id, id, JSON.stringify({ usuario: existing[0].nombre })]
        );

        res.json({
            success: true,
            message: 'Contraseña reseteada correctamente.'
        });

    } catch (error) {
        console.error('Error reseteando contraseña:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Cambiar estado activo/inactivo
 * PATCH /api/usuarios/:id/toggle-activo
 */
const toggleActivo = async (req, res) => {
    try {
        const { id } = req.params;

        // No permitir desactivarse a sí mismo
        if (parseInt(id) === req.user.id) {
            return res.status(400).json({
                success: false,
                message: 'No puedes desactivar tu propia cuenta.'
            });
        }

        const [usuarios] = await db.execute(
            'SELECT activo, nombre FROM usuarios WHERE id = ?',
            [id]
        );

        if (usuarios.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Usuario no encontrado.'
            });
        }

        const nuevoEstado = !usuarios[0].activo;

        await db.execute(
            'UPDATE usuarios SET activo = ? WHERE id = ?',
            [nuevoEstado, id]
        );

        // Registrar actividad
        await db.execute(
            `INSERT INTO historial_actividad (usuario_id, accion, entidad, entidad_id, detalles)
             VALUES (?, ?, 'usuarios', ?, ?)`,
            [req.user.id, nuevoEstado ? 'activar_usuario' : 'desactivar_usuario', id, 
             JSON.stringify({ usuario: usuarios[0].nombre })]
        );

        res.json({
            success: true,
            message: `Usuario ${nuevoEstado ? 'activado' : 'desactivado'} correctamente.`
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
 * Obtener roles disponibles
 * GET /api/usuarios/roles
 */
const getRoles = async (req, res) => {
    try {
        const [roles] = await db.execute(`
            SELECT r.*, COUNT(u.id) as total_usuarios
            FROM roles r
            LEFT JOIN usuarios u ON u.rol_id = r.id AND u.activo = TRUE
            GROUP BY r.id
        `);

        res.json({
            success: true,
            data: roles.map(r => ({
                ...r,
                permisos: JSON.parse(r.permisos || '{}')
            }))
        });

    } catch (error) {
        console.error('Error obteniendo roles:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Obtener historial de actividad (admin)
 * GET /api/usuarios/actividad
 */
const getHistorialActividad = async (req, res) => {
    try {
        const { usuario_id, accion, fecha_inicio, fecha_fin, limite } = req.query;

        let query = `
            SELECT h.*, u.nombre as usuario_nombre, u.email as usuario_email
            FROM historial_actividad h
            JOIN usuarios u ON u.id = h.usuario_id
            WHERE 1=1
        `;
        const params = [];

        if (usuario_id) {
            query += ' AND h.usuario_id = ?';
            params.push(usuario_id);
        }
        if (accion) {
            query += ' AND h.accion LIKE ?';
            params.push(`%${accion}%`);
        }
        if (fecha_inicio) {
            query += ' AND DATE(h.created_at) >= ?';
            params.push(fecha_inicio);
        }
        if (fecha_fin) {
            query += ' AND DATE(h.created_at) <= ?';
            params.push(fecha_fin);
        }

        query += ' ORDER BY h.created_at DESC';
        query += ` LIMIT ${parseInt(limite) || 100}`;

        const [actividad] = await db.execute(query, params);

        res.json({
            success: true,
            data: actividad.map(a => ({
                ...a,
                detalles: a.detalles ? JSON.parse(a.detalles) : null
            }))
        });

    } catch (error) {
        console.error('Error obteniendo actividad:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

module.exports = {
    getUsuarios,
    getUsuarioById,
    createUsuario,
    updateUsuario,
    resetPassword,
    toggleActivo,
    getRoles,
    getHistorialActividad
};

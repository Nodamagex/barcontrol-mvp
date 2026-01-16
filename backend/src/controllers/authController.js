const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/database');

/**
 * Login de usuario
 * POST /api/auth/login
 */
const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        // Buscar usuario
        const [users] = await db.execute(
            `SELECT u.*, r.nombre as rol_nombre, r.permisos 
             FROM usuarios u 
             JOIN roles r ON r.id = u.rol_id 
             WHERE u.email = ?`,
            [email]
        );

        if (users.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'Credenciales inválidas.'
            });
        }

        const user = users[0];

        // Verificar si usuario está activo
        if (!user.activo) {
            return res.status(401).json({
                success: false,
                message: 'Usuario inactivo. Contacta al administrador.'
            });
        }

        // Verificar contraseña
        const isValidPassword = await bcrypt.compare(password, user.password);
        if (!isValidPassword) {
            return res.status(401).json({
                success: false,
                message: 'Credenciales inválidas.'
            });
        }

        // Generar JWT
        const token = jwt.sign(
            { 
                userId: user.id, 
                email: user.email,
                rol: user.rol_nombre 
            },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
        );

        // Actualizar último acceso
        await db.execute(
            'UPDATE usuarios SET ultimo_acceso = NOW() WHERE id = ?',
            [user.id]
        );

        // Registrar actividad
        await db.execute(
            `INSERT INTO historial_actividad (usuario_id, accion, entidad, entidad_id, detalles)
             VALUES (?, 'login', 'usuarios', ?, ?)`,
            [user.id, user.id, JSON.stringify({ ip: req.ip })]
        );

        res.json({
            success: true,
            message: 'Inicio de sesión exitoso.',
            data: {
                token,
                user: {
                    id: user.id,
                    nombre: user.nombre,
                    email: user.email,
                    rol: user.rol_nombre,
                    permisos: JSON.parse(user.permisos || '{}')
                }
            }
        });

    } catch (error) {
        console.error('Error en login:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Obtener perfil del usuario actual
 * GET /api/auth/profile
 */
const getProfile = async (req, res) => {
    try {
        const [users] = await db.execute(
            `SELECT u.id, u.nombre, u.email, u.telefono, u.ultimo_acceso, u.created_at,
                    r.nombre as rol, r.permisos
             FROM usuarios u
             JOIN roles r ON r.id = u.rol_id
             WHERE u.id = ?`,
            [req.user.id]
        );

        if (users.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Usuario no encontrado.'
            });
        }

        const user = users[0];

        res.json({
            success: true,
            data: {
                id: user.id,
                nombre: user.nombre,
                email: user.email,
                telefono: user.telefono,
                rol: user.rol,
                permisos: JSON.parse(user.permisos || '{}'),
                ultimoAcceso: user.ultimo_acceso,
                createdAt: user.created_at
            }
        });

    } catch (error) {
        console.error('Error obteniendo perfil:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Cambiar contraseña
 * PUT /api/auth/change-password
 */
const changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        // Obtener usuario actual
        const [users] = await db.execute(
            'SELECT password FROM usuarios WHERE id = ?',
            [req.user.id]
        );

        if (users.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Usuario no encontrado.'
            });
        }

        // Verificar contraseña actual
        const isValidPassword = await bcrypt.compare(currentPassword, users[0].password);
        if (!isValidPassword) {
            return res.status(400).json({
                success: false,
                message: 'Contraseña actual incorrecta.'
            });
        }

        // Hash de nueva contraseña
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        // Actualizar contraseña
        await db.execute(
            'UPDATE usuarios SET password = ? WHERE id = ?',
            [hashedPassword, req.user.id]
        );

        // Registrar actividad
        await db.execute(
            `INSERT INTO historial_actividad (usuario_id, accion, entidad, entidad_id)
             VALUES (?, 'cambio_password', 'usuarios', ?)`,
            [req.user.id, req.user.id]
        );

        res.json({
            success: true,
            message: 'Contraseña actualizada correctamente.'
        });

    } catch (error) {
        console.error('Error cambiando contraseña:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Logout (invalidar sesión - solo registro)
 * POST /api/auth/logout
 */
const logout = async (req, res) => {
    try {
        // Registrar logout
        await db.execute(
            `INSERT INTO historial_actividad (usuario_id, accion, entidad, entidad_id)
             VALUES (?, 'logout', 'usuarios', ?)`,
            [req.user.id, req.user.id]
        );

        res.json({
            success: true,
            message: 'Sesión cerrada correctamente.'
        });

    } catch (error) {
        console.error('Error en logout:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

module.exports = {
    login,
    getProfile,
    changePassword,
    logout
};

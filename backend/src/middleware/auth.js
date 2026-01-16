const jwt = require('jsonwebtoken');
const db = require('../config/database');

/**
 * Middleware de autenticación JWT
 */
const authenticate = async (req, res, next) => {
    try {
        // Obtener token del header
        const authHeader = req.headers.authorization;
        
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                success: false,
                message: 'Acceso denegado. Token no proporcionado.'
            });
        }

        const token = authHeader.split(' ')[1];

        // Verificar token
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Obtener usuario de la base de datos
        const [users] = await db.execute(
            `SELECT u.id, u.nombre, u.email, u.rol_id, r.nombre as rol, r.permisos
             FROM usuarios u 
             JOIN roles r ON r.id = u.rol_id 
             WHERE u.id = ? AND u.activo = TRUE`,
            [decoded.userId]
        );

        if (users.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'Usuario no encontrado o inactivo.'
            });
        }

        // Agregar usuario al request
        req.user = {
            id: users[0].id,
            nombre: users[0].nombre,
            email: users[0].email,
            rolId: users[0].rol_id,
            rol: users[0].rol,
            permisos: JSON.parse(users[0].permisos || '{}')
        };

        next();
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({
                success: false,
                message: 'Token expirado. Por favor, inicie sesión nuevamente.'
            });
        }
        if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({
                success: false,
                message: 'Token inválido.'
            });
        }
        console.error('Error en autenticación:', error);
        return res.status(500).json({
            success: false,
            message: 'Error en la autenticación.'
        });
    }
};

/**
 * Middleware de control de acceso por roles (RBAC)
 * @param  {...string} allowedRoles - Roles permitidos
 */
const authorize = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Usuario no autenticado.'
            });
        }

        // Admin tiene acceso total
        if (req.user.rol === 'administrador' || req.user.permisos.all) {
            return next();
        }

        // Verificar si el rol del usuario está en los permitidos
        if (!allowedRoles.includes(req.user.rol)) {
            return res.status(403).json({
                success: false,
                message: 'No tienes permisos para realizar esta acción.'
            });
        }

        next();
    };
};

/**
 * Middleware para verificar permisos específicos
 * @param {string} permiso - Permiso requerido
 * @param {string} accion - Acción específica (opcional)
 */
const checkPermission = (permiso, accion = null) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Usuario no autenticado.'
            });
        }

        const permisos = req.user.permisos;

        // Admin tiene acceso total
        if (permisos.all) {
            return next();
        }

        // Verificar permiso
        if (!permisos[permiso]) {
            return res.status(403).json({
                success: false,
                message: `No tienes permiso para: ${permiso}`
            });
        }

        // Si hay acción específica, verificar
        if (accion && Array.isArray(permisos[permiso])) {
            if (!permisos[permiso].includes(accion)) {
                return res.status(403).json({
                    success: false,
                    message: `No tienes permiso para: ${permiso} - ${accion}`
                });
            }
        }

        next();
    };
};

module.exports = {
    authenticate,
    authorize,
    checkPermission
};

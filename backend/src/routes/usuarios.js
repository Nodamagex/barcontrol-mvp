const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const usuariosController = require('../controllers/usuariosController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

// Todas las rutas requieren autenticación
router.use(authenticate);

// Validaciones
const createUsuarioValidation = [
    body('nombre').notEmpty().withMessage('Nombre requerido'),
    body('email').isEmail().withMessage('Email inválido'),
    body('password').isLength({ min: 6 }).withMessage('Contraseña debe tener al menos 6 caracteres'),
    body('rol_id').isInt().withMessage('Rol requerido')
];

const resetPasswordValidation = [
    body('new_password').isLength({ min: 6 }).withMessage('Contraseña debe tener al menos 6 caracteres')
];

// Rutas de consulta (admin)
router.get('/', authorize('administrador'), usuariosController.getUsuarios);
router.get('/roles', authorize('administrador'), usuariosController.getRoles);
router.get('/actividad', authorize('administrador'), usuariosController.getHistorialActividad);
router.get('/:id', authorize('administrador'), usuariosController.getUsuarioById);

// Gestión de usuarios (admin)
router.post('/', authorize('administrador'), createUsuarioValidation, validate, usuariosController.createUsuario);
router.put('/:id', authorize('administrador'), usuariosController.updateUsuario);
router.patch('/:id/reset-password', authorize('administrador'), resetPasswordValidation, validate, usuariosController.resetPassword);
router.patch('/:id/toggle-activo', authorize('administrador'), usuariosController.toggleActivo);

module.exports = router;

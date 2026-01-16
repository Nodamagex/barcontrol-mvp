const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');

// Validaciones
const loginValidation = [
    body('email').isEmail().withMessage('Email inválido'),
    body('password').notEmpty().withMessage('Contraseña requerida')
];

const changePasswordValidation = [
    body('currentPassword').notEmpty().withMessage('Contraseña actual requerida'),
    body('newPassword')
        .isLength({ min: 6 })
        .withMessage('La nueva contraseña debe tener al menos 6 caracteres')
];

// Rutas públicas
router.post('/login', loginValidation, validate, authController.login);

// Rutas protegidas
router.get('/profile', authenticate, authController.getProfile);
router.put('/change-password', authenticate, changePasswordValidation, validate, authController.changePassword);
router.post('/logout', authenticate, authController.logout);

module.exports = router;

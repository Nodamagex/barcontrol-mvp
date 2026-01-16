const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const cuentasController = require('../controllers/cuentasController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

// Todas las rutas requieren autenticación
router.use(authenticate);

// Validaciones
const abrirCuentaValidation = [
    body('mesa_id').isInt().withMessage('ID de mesa requerido'),
    body('clientes').optional().isInt({ min: 1 }).withMessage('Número de clientes inválido')
];

const pagarValidation = [
    body('metodo_pago').isIn(['efectivo', 'tarjeta', 'mixto']).withMessage('Método de pago no válido'),
    body('pago_efectivo').optional().isFloat({ min: 0 }).withMessage('Monto de efectivo inválido'),
    body('pago_tarjeta').optional().isFloat({ min: 0 }).withMessage('Monto de tarjeta inválido')
];

// Rutas
router.get('/', cuentasController.getCuentas);
router.get('/:id', cuentasController.getCuentaById);

// Abrir cuenta (mesero)
router.post('/', authorize('administrador', 'mesero'), abrirCuentaValidation, validate, cuentasController.abrirCuenta);

// Cerrar cuenta (mesero, cajero)
router.patch('/:id/cerrar', authorize('administrador', 'cajero', 'mesero'), cuentasController.cerrarCuenta);

// Pagar cuenta (cajero)
router.patch('/:id/pagar', authorize('administrador', 'cajero'), pagarValidation, validate, cuentasController.pagarCuenta);

// Cancelar cuenta (admin)
router.delete('/:id', authorize('administrador'), cuentasController.cancelarCuenta);

module.exports = router;

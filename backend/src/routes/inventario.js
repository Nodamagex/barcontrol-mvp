const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const inventarioController = require('../controllers/inventarioController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

// Todas las rutas requieren autenticación
router.use(authenticate);

// Validaciones
const createProductoValidation = [
    body('nombre').notEmpty().withMessage('Nombre requerido'),
    body('precio').isFloat({ min: 0 }).withMessage('Precio debe ser mayor o igual a 0'),
    body('preparacion_en').optional().isIn(['barra', 'cocina', 'directo']).withMessage('Destino no válido')
];

const entradaValidation = [
    body('cantidad').isFloat({ min: 0.01 }).withMessage('Cantidad debe ser mayor a 0'),
    body('motivo').optional().isString()
];

const ajusteValidation = [
    body('stock_nuevo').isFloat({ min: 0 }).withMessage('Stock debe ser mayor o igual a 0'),
    body('motivo').optional().isString()
];

// Rutas de consulta (todos pueden ver)
router.get('/', inventarioController.getInventario);
router.get('/alertas', inventarioController.getAlertasStock);
router.get('/categorias', inventarioController.getCategorias);
router.get('/:producto_id/movimientos', inventarioController.getMovimientos);

// Gestión de productos (admin)
router.post('/productos', authorize('administrador'), createProductoValidation, validate, inventarioController.createProducto);
router.put('/productos/:id', authorize('administrador'), inventarioController.updateProducto);

// Gestión de stock (admin, cajero)
router.post('/:producto_id/entrada', authorize('administrador', 'cajero'), entradaValidation, validate, inventarioController.registrarEntrada);
router.post('/:producto_id/ajuste', authorize('administrador'), ajusteValidation, validate, inventarioController.registrarAjuste);
router.patch('/:producto_id/config', authorize('administrador'), inventarioController.updateConfigStock);

module.exports = router;

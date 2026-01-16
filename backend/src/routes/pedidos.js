const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const pedidosController = require('../controllers/pedidosController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

// Todas las rutas requieren autenticación
router.use(authenticate);

// Validaciones
const createPedidoValidation = [
    body('cuenta_id').isInt().withMessage('ID de cuenta requerido'),
    body('items').isArray({ min: 1 }).withMessage('Debe incluir al menos un producto'),
    body('items.*.producto_id').isInt().withMessage('ID de producto inválido'),
    body('items.*.cantidad').isInt({ min: 1 }).withMessage('Cantidad debe ser mayor a 0')
];

const estadoValidation = [
    body('estado').isIn(['pendiente', 'en_preparacion', 'listo', 'entregado', 'cancelado'])
        .withMessage('Estado no válido')
];

// Rutas
router.get('/', pedidosController.getPedidos);
router.get('/pendientes/:destino', pedidosController.getPedidosPendientes);
router.get('/:id', pedidosController.getPedidoById);

// Crear pedido (mesero, admin)
router.post('/', authorize('administrador', 'mesero', 'cajero'), createPedidoValidation, validate, pedidosController.createPedido);

// Cambiar estado (todos los roles pueden cambiar estado)
router.patch('/:id/estado', authorize('administrador', 'mesero', 'cajero', 'bartender', 'cocina'), estadoValidation, validate, pedidosController.updateEstadoPedido);

// Cancelar item (mesero, admin)
router.patch('/:id/items/:itemId/cancelar', authorize('administrador', 'mesero'), pedidosController.cancelarItem);

module.exports = router;

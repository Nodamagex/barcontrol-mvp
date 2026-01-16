const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const mesasController = require('../controllers/mesasController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

// Todas las rutas requieren autenticación
router.use(authenticate);

// Validaciones
const createMesaValidation = [
    body('numero').isInt({ min: 1 }).withMessage('Número de mesa requerido'),
    body('capacidad').optional().isInt({ min: 1 }).withMessage('Capacidad debe ser mayor a 0')
];

const estadoValidation = [
    body('estado').isIn(['libre', 'ocupada', 'en_consumo', 'cerrada', 'reservada'])
        .withMessage('Estado no válido')
];

// Rutas
router.get('/', mesasController.getMesas);
router.get('/:id', mesasController.getMesaById);

// Solo admin puede crear/modificar mesas
router.post('/', authorize('administrador'), createMesaValidation, validate, mesasController.createMesa);
router.put('/:id', authorize('administrador'), mesasController.updateMesa);

// Operaciones de mesa (mesero, cajero, admin)
router.patch('/:id/estado', authorize('administrador', 'cajero', 'mesero'), estadoValidation, validate, mesasController.cambiarEstadoMesa);
router.patch('/:id/asignar', authorize('administrador', 'cajero'), mesasController.asignarMesero);
router.patch('/:id/liberar', authorize('administrador', 'cajero', 'mesero'), mesasController.liberarMesa);

module.exports = router;

const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const cierresController = require('../controllers/cierresController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

// Todas las rutas requieren autenticación
router.use(authenticate);

// Validaciones
const cierreCajaValidation = [
    body('efectivo_caja').isFloat({ min: 0 }).withMessage('Efectivo en caja requerido'),
    body('turno').optional().isIn(['matutino', 'vespertino', 'nocturno', 'completo'])
        .withMessage('Turno no válido')
];

const cierreInventarioValidation = [
    body('conteo_fisico').optional().isArray(),
    body('conteo_fisico.*.producto_id').optional().isInt(),
    body('conteo_fisico.*.cantidad_fisica').optional().isFloat({ min: 0 })
];

// Rutas de consulta
router.get('/resumen-dia', authorize('administrador', 'cajero'), cierresController.getResumenDia);
router.get('/', authorize('administrador', 'cajero'), cierresController.getCierres);
router.get('/:id', authorize('administrador', 'cajero'), cierresController.getCierreById);

// Crear cierres (cajero, admin)
router.post('/caja', authorize('administrador', 'cajero'), cierreCajaValidation, validate, cierresController.crearCierreCaja);
router.post('/inventario', authorize('administrador'), cierreInventarioValidation, validate, cierresController.crearCierreInventario);

// Revisar cierre (solo admin)
router.patch('/:id/revisar', authorize('administrador'), cierresController.revisarCierre);

module.exports = router;

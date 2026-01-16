const express = require('express');
const router = express.Router();

// Importar rutas
const authRoutes = require('./auth');
const mesasRoutes = require('./mesas');
const pedidosRoutes = require('./pedidos');
const cuentasRoutes = require('./cuentas');
const inventarioRoutes = require('./inventario');
const cierresRoutes = require('./cierres');
const usuariosRoutes = require('./usuarios');

// Montar rutas
router.use('/auth', authRoutes);
router.use('/mesas', mesasRoutes);
router.use('/pedidos', pedidosRoutes);
router.use('/cuentas', cuentasRoutes);
router.use('/inventario', inventarioRoutes);
router.use('/cierres', cierresRoutes);
router.use('/usuarios', usuariosRoutes);

// Ruta de salud
router.get('/health', (req, res) => {
    res.json({
        success: true,
        message: 'BarControl API funcionando correctamente',
        timestamp: new Date().toISOString()
    });
});

module.exports = router;

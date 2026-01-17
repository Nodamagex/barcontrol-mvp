const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

// Valores por defecto si no hay .env
if (!process.env.JWT_SECRET) {
    process.env.JWT_SECRET = 'barcontrol_super_secret_key_2024';
    process.env.JWT_EXPIRES_IN = '8h';
    process.env.DB_HOST = 'localhost';
    process.env.DB_PORT = '3306';
    process.env.DB_USER = 'root';
    process.env.DB_PASSWORD = '';
    process.env.DB_NAME = 'barcontrol';
    process.env.CORS_ORIGIN = 'http://localhost:4200';
    console.log('⚠️  Usando configuración por defecto (no se encontró .env)');
}

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const routes = require('./routes');

const app = express();
const PORT = process.env.PORT || 3000;

// ============================================
// MIDDLEWARE
// ============================================

// Seguridad
app.use(helmet());

// CORS
app.use(cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:4200',
    credentials: true
}));

// Parseo de JSON
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Logging
if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
}

// ============================================
// RUTAS
// ============================================

// API Routes
app.use('/api', routes);

// ============================================
// SERVIR FRONTEND (Producción)
// ============================================
const frontendPath = path.join(__dirname, '..', '..', 'frontend-dist');

// Servir archivos estáticos del frontend
app.use(express.static(frontendPath));

// Todas las rutas que no sean /api van al frontend (SPA)
app.get('*', (req, res) => {
    // Si es una ruta de API que no existe, devolver 404 JSON
    if (req.path.startsWith('/api')) {
        return res.status(404).json({
            success: false,
            message: `Ruta no encontrada: ${req.method} ${req.originalUrl}`
        });
    }
    // Si no, servir el index.html del frontend
    res.sendFile(path.join(frontendPath, 'index.html'));
});

// Error handler global
app.use((err, req, res, next) => {
    console.error('Error:', err);
    
    res.status(err.status || 500).json({
        success: false,
        message: err.message || 'Error interno del servidor',
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
});

// ============================================
// INICIAR SERVIDOR
// ============================================

const initDatabase = require('./scripts/initDatabase');

const startServer = async () => {
    try {
        // Inicializar base de datos automáticamente
        await initDatabase();
        
        app.listen(PORT, () => {
            console.log(`
╔═══════════════════════════════════════════════════╗
║                                                   ║
║   🍺 BarControl API v1.0.0                        ║
║   Sistema de Gestión Integral para Bares          ║
║                                                   ║
║   Servidor corriendo en puerto: ${PORT}              ║
║   Entorno: ${process.env.NODE_ENV || 'development'}                          ║
║                                                   ║
╚═══════════════════════════════════════════════════╝
            `);
        });
    } catch (error) {
        console.error('❌ Error iniciando servidor:', error.message);
        process.exit(1);
    }
};

startServer();

module.exports = app;

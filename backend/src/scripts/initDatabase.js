/**
 * Script de inicialización automática de base de datos
 * Se ejecuta al arrancar el servidor si las tablas no existen
 */

const db = require('../config/database');
const bcrypt = require('bcrypt');

const initDatabase = async () => {
    let connection;
    try {
        connection = await db.getConnection();
        console.log('🔍 Verificando estructura de base de datos...');

        // Verificar si las tablas existen
        const [tables] = await connection.execute(
            "SHOW TABLES LIKE 'roles'"
        );

        if (tables.length > 0) {
            console.log('✅ Base de datos ya está inicializada');
            return true;
        }

        console.log('📦 Creando estructura de base de datos...');

        // ============================================
        // CREAR TABLAS
        // ============================================

        // Tabla roles
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS roles (
                id INT PRIMARY KEY AUTO_INCREMENT,
                nombre VARCHAR(50) NOT NULL UNIQUE,
                descripcion VARCHAR(255),
                permisos JSON,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('  ✓ Tabla roles');

        // Tabla usuarios
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS usuarios (
                id INT PRIMARY KEY AUTO_INCREMENT,
                nombre VARCHAR(100) NOT NULL,
                email VARCHAR(100) NOT NULL UNIQUE,
                password VARCHAR(255) NOT NULL,
                telefono VARCHAR(20),
                rol_id INT NOT NULL,
                activo BOOLEAN DEFAULT TRUE,
                ultimo_acceso TIMESTAMP NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (rol_id) REFERENCES roles(id)
            )
        `);
        console.log('  ✓ Tabla usuarios');

        // Tabla categorias_productos
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS categorias_productos (
                id INT PRIMARY KEY AUTO_INCREMENT,
                nombre VARCHAR(100) NOT NULL,
                descripcion VARCHAR(255),
                tipo ENUM('bebida', 'comida', 'insumo', 'otro') DEFAULT 'otro',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('  ✓ Tabla categorias_productos');

        // Tabla productos
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS productos (
                id INT PRIMARY KEY AUTO_INCREMENT,
                codigo VARCHAR(50) UNIQUE,
                nombre VARCHAR(100) NOT NULL,
                descripcion TEXT,
                categoria_id INT,
                precio DECIMAL(10,2) NOT NULL,
                costo DECIMAL(10,2) DEFAULT 0,
                imagen_url VARCHAR(255),
                disponible BOOLEAN DEFAULT TRUE,
                preparacion_en ENUM('barra', 'cocina', 'directo') DEFAULT 'directo',
                tiempo_preparacion INT DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (categoria_id) REFERENCES categorias_productos(id)
            )
        `);
        console.log('  ✓ Tabla productos');

        // Tabla inventario
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS inventario (
                id INT PRIMARY KEY AUTO_INCREMENT,
                producto_id INT NOT NULL UNIQUE,
                stock_actual DECIMAL(10,2) DEFAULT 0,
                stock_minimo DECIMAL(10,2) DEFAULT 5,
                unidad_medida VARCHAR(20) DEFAULT 'unidad',
                ubicacion VARCHAR(100),
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (producto_id) REFERENCES productos(id)
            )
        `);
        console.log('  ✓ Tabla inventario');

        // Tabla movimientos_inventario
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS movimientos_inventario (
                id INT PRIMARY KEY AUTO_INCREMENT,
                producto_id INT NOT NULL,
                tipo ENUM('entrada', 'salida', 'ajuste', 'venta') NOT NULL,
                cantidad DECIMAL(10,2) NOT NULL,
                stock_anterior DECIMAL(10,2),
                stock_nuevo DECIMAL(10,2),
                motivo VARCHAR(255),
                usuario_id INT,
                referencia_id INT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (producto_id) REFERENCES productos(id),
                FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
            )
        `);
        console.log('  ✓ Tabla movimientos_inventario');

        // Tabla mesas
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS mesas (
                id INT PRIMARY KEY AUTO_INCREMENT,
                numero INT NOT NULL UNIQUE,
                nombre VARCHAR(50),
                capacidad INT DEFAULT 4,
                ubicacion VARCHAR(100),
                estado ENUM('libre', 'ocupada', 'en_consumo', 'cerrada', 'reservada') DEFAULT 'libre',
                mesero_id INT,
                activa BOOLEAN DEFAULT TRUE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (mesero_id) REFERENCES usuarios(id)
            )
        `);
        console.log('  ✓ Tabla mesas');

        // Tabla cuentas
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS cuentas (
                id INT PRIMARY KEY AUTO_INCREMENT,
                mesa_id INT NOT NULL,
                numero_cuenta VARCHAR(20) UNIQUE,
                estado ENUM('abierta', 'cerrada', 'pagada', 'cancelada') DEFAULT 'abierta',
                subtotal DECIMAL(10,2) DEFAULT 0,
                impuestos DECIMAL(10,2) DEFAULT 0,
                descuento DECIMAL(10,2) DEFAULT 0,
                propina DECIMAL(10,2) DEFAULT 0,
                total DECIMAL(10,2) DEFAULT 0,
                metodo_pago ENUM('efectivo', 'tarjeta', 'mixto', 'pendiente') DEFAULT 'pendiente',
                pago_efectivo DECIMAL(10,2) DEFAULT 0,
                pago_tarjeta DECIMAL(10,2) DEFAULT 0,
                mesero_id INT,
                cajero_id INT,
                clientes INT DEFAULT 1,
                notas TEXT,
                abierta_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                cerrada_at TIMESTAMP NULL,
                FOREIGN KEY (mesa_id) REFERENCES mesas(id),
                FOREIGN KEY (mesero_id) REFERENCES usuarios(id),
                FOREIGN KEY (cajero_id) REFERENCES usuarios(id)
            )
        `);
        console.log('  ✓ Tabla cuentas');

        // Tabla pedidos
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS pedidos (
                id INT PRIMARY KEY AUTO_INCREMENT,
                cuenta_id INT NOT NULL,
                mesa_id INT NOT NULL,
                numero_pedido VARCHAR(20) UNIQUE,
                estado ENUM('pendiente', 'en_preparacion', 'listo', 'entregado', 'cancelado') DEFAULT 'pendiente',
                destino ENUM('barra', 'cocina', 'directo') DEFAULT 'directo',
                prioridad ENUM('normal', 'urgente') DEFAULT 'normal',
                mesero_id INT NOT NULL,
                preparado_por INT,
                notas TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                preparacion_inicio TIMESTAMP NULL,
                preparacion_fin TIMESTAMP NULL,
                entregado_at TIMESTAMP NULL,
                FOREIGN KEY (cuenta_id) REFERENCES cuentas(id),
                FOREIGN KEY (mesa_id) REFERENCES mesas(id),
                FOREIGN KEY (mesero_id) REFERENCES usuarios(id),
                FOREIGN KEY (preparado_por) REFERENCES usuarios(id)
            )
        `);
        console.log('  ✓ Tabla pedidos');

        // Tabla detalle_pedidos
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS detalle_pedidos (
                id INT PRIMARY KEY AUTO_INCREMENT,
                pedido_id INT NOT NULL,
                producto_id INT NOT NULL,
                cantidad INT NOT NULL DEFAULT 1,
                precio_unitario DECIMAL(10,2) NOT NULL,
                subtotal DECIMAL(10,2) NOT NULL,
                notas VARCHAR(255),
                estado ENUM('pendiente', 'preparando', 'listo', 'entregado', 'cancelado') DEFAULT 'pendiente',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
                FOREIGN KEY (producto_id) REFERENCES productos(id)
            )
        `);
        console.log('  ✓ Tabla detalle_pedidos');

        // Tabla cierres
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS cierres (
                id INT PRIMARY KEY AUTO_INCREMENT,
                fecha DATE NOT NULL,
                tipo ENUM('caja', 'inventario', 'diario') NOT NULL,
                turno ENUM('matutino', 'vespertino', 'nocturno', 'completo') DEFAULT 'completo',
                total_ventas DECIMAL(10,2) DEFAULT 0,
                total_efectivo DECIMAL(10,2) DEFAULT 0,
                total_tarjeta DECIMAL(10,2) DEFAULT 0,
                efectivo_caja DECIMAL(10,2) DEFAULT 0,
                diferencia DECIMAL(10,2) DEFAULT 0,
                cuentas_cerradas INT DEFAULT 0,
                pedidos_totales INT DEFAULT 0,
                estado ENUM('abierto', 'cerrado', 'revisado') DEFAULT 'abierto',
                usuario_id INT NOT NULL,
                revisado_por INT,
                notas TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                cerrado_at TIMESTAMP NULL,
                FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
                FOREIGN KEY (revisado_por) REFERENCES usuarios(id)
            )
        `);
        console.log('  ✓ Tabla cierres');

        // Tabla historial_actividad
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS historial_actividad (
                id INT PRIMARY KEY AUTO_INCREMENT,
                usuario_id INT NOT NULL,
                accion VARCHAR(100) NOT NULL,
                entidad VARCHAR(50),
                entidad_id INT,
                detalles JSON,
                ip_address VARCHAR(45),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
            )
        `);
        console.log('  ✓ Tabla historial_actividad');

        // Tabla configuracion
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS configuracion (
                id INT PRIMARY KEY AUTO_INCREMENT,
                clave VARCHAR(50) NOT NULL UNIQUE,
                valor TEXT,
                tipo VARCHAR(20) DEFAULT 'string',
                descripcion VARCHAR(255),
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
        `);
        console.log('  ✓ Tabla configuracion');

        // ============================================
        // INSERTAR DATOS INICIALES
        // ============================================
        console.log('📝 Insertando datos iniciales...');

        // Roles
        await connection.execute(`
            INSERT INTO roles (nombre, descripcion, permisos) VALUES
            ('administrador', 'Acceso total al sistema', '{"all": true}'),
            ('cajero', 'Gestión de caja y pagos', '{"cuentas": true, "pagos": true, "cierres": true}'),
            ('mesero', 'Atención de mesas y pedidos', '{"mesas": true, "pedidos": true}'),
            ('bartender', 'Preparación en barra', '{"pedidos": ["ver", "preparar"]}'),
            ('cocina', 'Preparación en cocina', '{"pedidos": ["ver", "preparar"]}')
        `);
        console.log('  ✓ Roles creados');

        // Usuario administrador
        const hashedPassword = await bcrypt.hash('admin123', 10);
        await connection.execute(
            `INSERT INTO usuarios (nombre, email, password, rol_id) VALUES (?, ?, ?, ?)`,
            ['Administrador', 'admin@barcontrol.com', hashedPassword, 1]
        );
        console.log('  ✓ Usuario admin creado (admin@barcontrol.com / admin123)');

        // Categorías de productos
        await connection.execute(`
            INSERT INTO categorias_productos (nombre, descripcion, tipo) VALUES
            ('Cervezas', 'Cervezas nacionales e importadas', 'bebida'),
            ('Licores', 'Licores y destilados', 'bebida'),
            ('Cócteles', 'Cócteles y bebidas preparadas', 'bebida'),
            ('Refrescos', 'Bebidas sin alcohol', 'bebida'),
            ('Entradas', 'Botanas y entradas', 'comida'),
            ('Platos Fuertes', 'Platos principales', 'comida'),
            ('Postres', 'Postres y dulces', 'comida'),
            ('Insumos', 'Insumos de bar', 'insumo')
        `);
        console.log('  ✓ Categorías creadas');

        // Productos de ejemplo
        await connection.execute(`
            INSERT INTO productos (codigo, nombre, categoria_id, precio, costo, preparacion_en) VALUES
            ('CRV001', 'Corona Extra', 1, 45.00, 22.00, 'directo'),
            ('CRV002', 'Heineken', 1, 55.00, 28.00, 'directo'),
            ('CRV003', 'Modelo Especial', 1, 45.00, 22.00, 'directo'),
            ('LIC001', 'Tequila Don Julio - Shot', 2, 85.00, 35.00, 'barra'),
            ('LIC002', 'Whisky Johnnie Walker - Shot', 2, 95.00, 45.00, 'barra'),
            ('COC001', 'Margarita', 3, 120.00, 40.00, 'barra'),
            ('COC002', 'Mojito', 3, 110.00, 35.00, 'barra'),
            ('COC003', 'Piña Colada', 3, 130.00, 45.00, 'barra'),
            ('REF001', 'Coca-Cola', 4, 35.00, 12.00, 'directo'),
            ('REF002', 'Agua Mineral', 4, 30.00, 10.00, 'directo'),
            ('ENT001', 'Nachos con Queso', 5, 95.00, 35.00, 'cocina'),
            ('ENT002', 'Alitas BBQ (12 pzas)', 5, 165.00, 70.00, 'cocina'),
            ('PLA001', 'Hamburguesa Clásica', 6, 145.00, 55.00, 'cocina'),
            ('PLA002', 'Tacos al Pastor (3 pzas)', 6, 85.00, 30.00, 'cocina')
        `);
        console.log('  ✓ Productos creados');

        // Inventario inicial
        await connection.execute(`
            INSERT INTO inventario (producto_id, stock_actual, stock_minimo, unidad_medida) VALUES
            (1, 48, 12, 'botella'),
            (2, 36, 12, 'botella'),
            (3, 48, 12, 'botella'),
            (4, 1, 0.2, 'litro'),
            (5, 0.75, 0.2, 'litro'),
            (6, 50, 10, 'porcion'),
            (7, 50, 10, 'porcion'),
            (8, 30, 10, 'porcion'),
            (9, 24, 12, 'lata'),
            (10, 24, 12, 'botella'),
            (11, 30, 10, 'porcion'),
            (12, 25, 10, 'porcion'),
            (13, 20, 8, 'porcion'),
            (14, 30, 10, 'porcion')
        `);
        console.log('  ✓ Inventario inicial creado');

        // Mesas iniciales
        await connection.execute(`
            INSERT INTO mesas (numero, nombre, capacidad, ubicacion) VALUES
            (1, 'Mesa 1', 4, 'interior'),
            (2, 'Mesa 2', 4, 'interior'),
            (3, 'Mesa 3', 6, 'interior'),
            (4, 'Mesa 4', 2, 'interior'),
            (5, 'Mesa 5', 4, 'terraza'),
            (6, 'Mesa 6', 6, 'terraza'),
            (7, 'Barra 1', 2, 'barra'),
            (8, 'Barra 2', 2, 'barra')
        `);
        console.log('  ✓ Mesas creadas');

        // Configuración inicial
        await connection.execute(`
            INSERT INTO configuracion (clave, valor, tipo, descripcion) VALUES
            ('nombre_negocio', 'Mi Bar', 'string', 'Nombre del establecimiento'),
            ('porcentaje_iva', '16', 'number', 'Porcentaje de IVA'),
            ('propina_sugerida', '15', 'number', 'Porcentaje de propina sugerida'),
            ('moneda', 'MXN', 'string', 'Moneda del sistema'),
            ('hora_cierre', '02:00', 'string', 'Hora de cierre del establecimiento'),
            ('stock_alerta', '10', 'number', 'Umbral para alertas de stock bajo')
        `);
        console.log('  ✓ Configuración inicial creada');

        console.log('');
        console.log('🎉 ¡Base de datos inicializada correctamente!');
        console.log('');
        console.log('📧 Usuario administrador:');
        console.log('   Email: admin@barcontrol.com');
        console.log('   Password: admin123');
        console.log('');

        return true;

    } catch (error) {
        console.error('❌ Error inicializando base de datos:', error.message);
        throw error;
    } finally {
        if (connection) connection.release();
    }
};

module.exports = initDatabase;

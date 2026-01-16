-- ============================================
-- BarControl MVP - Esquema de Base de Datos
-- Sistema de Gestión Integral para Bares
-- ============================================

CREATE DATABASE IF NOT EXISTS barcontrol;
USE barcontrol;

-- ============================================
-- TABLA: roles
-- ============================================
CREATE TABLE roles (
    id INT PRIMARY KEY AUTO_INCREMENT,
    nombre VARCHAR(50) NOT NULL UNIQUE,
    descripcion VARCHAR(255),
    permisos JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- TABLA: usuarios
-- ============================================
CREATE TABLE usuarios (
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
);

-- ============================================
-- TABLA: categorias_productos
-- ============================================
CREATE TABLE categorias_productos (
    id INT PRIMARY KEY AUTO_INCREMENT,
    nombre VARCHAR(100) NOT NULL,
    descripcion VARCHAR(255),
    tipo ENUM('bebida', 'comida', 'insumo', 'otro') DEFAULT 'otro',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- TABLA: productos
-- ============================================
CREATE TABLE productos (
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
    tiempo_preparacion INT DEFAULT 0 COMMENT 'Tiempo en minutos',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (categoria_id) REFERENCES categorias_productos(id)
);

-- ============================================
-- TABLA: inventario
-- ============================================
CREATE TABLE inventario (
    id INT PRIMARY KEY AUTO_INCREMENT,
    producto_id INT NOT NULL UNIQUE,
    stock_actual DECIMAL(10,2) DEFAULT 0,
    stock_minimo DECIMAL(10,2) DEFAULT 5,
    unidad_medida VARCHAR(20) DEFAULT 'unidad',
    ubicacion VARCHAR(100),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (producto_id) REFERENCES productos(id)
);

-- ============================================
-- TABLA: movimientos_inventario
-- ============================================
CREATE TABLE movimientos_inventario (
    id INT PRIMARY KEY AUTO_INCREMENT,
    producto_id INT NOT NULL,
    tipo ENUM('entrada', 'salida', 'ajuste', 'venta') NOT NULL,
    cantidad DECIMAL(10,2) NOT NULL,
    stock_anterior DECIMAL(10,2),
    stock_nuevo DECIMAL(10,2),
    motivo VARCHAR(255),
    usuario_id INT,
    referencia_id INT COMMENT 'ID de pedido o cierre relacionado',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (producto_id) REFERENCES productos(id),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

-- ============================================
-- TABLA: mesas
-- ============================================
CREATE TABLE mesas (
    id INT PRIMARY KEY AUTO_INCREMENT,
    numero INT NOT NULL UNIQUE,
    nombre VARCHAR(50),
    capacidad INT DEFAULT 4,
    ubicacion VARCHAR(100) COMMENT 'terraza, interior, barra',
    estado ENUM('libre', 'ocupada', 'en_consumo', 'cerrada', 'reservada') DEFAULT 'libre',
    mesero_id INT,
    activa BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (mesero_id) REFERENCES usuarios(id)
);

-- ============================================
-- TABLA: cuentas
-- ============================================
CREATE TABLE cuentas (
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
);

-- ============================================
-- TABLA: pedidos
-- ============================================
CREATE TABLE pedidos (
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
);

-- ============================================
-- TABLA: detalle_pedidos
-- ============================================
CREATE TABLE detalle_pedidos (
    id INT PRIMARY KEY AUTO_INCREMENT,
    pedido_id INT NOT NULL,
    producto_id INT NOT NULL,
    cantidad INT NOT NULL DEFAULT 1,
    precio_unitario DECIMAL(10,2) NOT NULL,
    subtotal DECIMAL(10,2) NOT NULL,
    notas VARCHAR(255) COMMENT 'Modificaciones: sin hielo, término medio, etc',
    estado ENUM('pendiente', 'preparando', 'listo', 'entregado', 'cancelado') DEFAULT 'pendiente',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
    FOREIGN KEY (producto_id) REFERENCES productos(id)
);

-- ============================================
-- TABLA: cierres
-- ============================================
CREATE TABLE cierres (
    id INT PRIMARY KEY AUTO_INCREMENT,
    fecha DATE NOT NULL,
    tipo ENUM('caja', 'inventario', 'diario') NOT NULL,
    turno ENUM('matutino', 'vespertino', 'nocturno', 'completo') DEFAULT 'completo',
    
    -- Cuadre de caja
    total_ventas DECIMAL(10,2) DEFAULT 0,
    total_efectivo DECIMAL(10,2) DEFAULT 0,
    total_tarjeta DECIMAL(10,2) DEFAULT 0,
    efectivo_caja DECIMAL(10,2) DEFAULT 0 COMMENT 'Efectivo físico contado',
    diferencia DECIMAL(10,2) DEFAULT 0,
    
    -- Contadores
    cuentas_cerradas INT DEFAULT 0,
    pedidos_totales INT DEFAULT 0,
    
    -- Metadatos
    estado ENUM('abierto', 'cerrado', 'revisado') DEFAULT 'abierto',
    usuario_id INT NOT NULL,
    revisado_por INT,
    notas TEXT,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    cerrado_at TIMESTAMP NULL,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
    FOREIGN KEY (revisado_por) REFERENCES usuarios(id),
    UNIQUE KEY unique_fecha_turno (fecha, turno)
);

-- ============================================
-- TABLA: historial_actividad
-- ============================================
CREATE TABLE historial_actividad (
    id INT PRIMARY KEY AUTO_INCREMENT,
    usuario_id INT NOT NULL,
    accion VARCHAR(100) NOT NULL,
    entidad VARCHAR(50) COMMENT 'mesa, pedido, cuenta, etc',
    entidad_id INT,
    detalles JSON,
    ip_address VARCHAR(45),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

-- ============================================
-- TABLA: configuracion
-- ============================================
CREATE TABLE configuracion (
    id INT PRIMARY KEY AUTO_INCREMENT,
    clave VARCHAR(50) NOT NULL UNIQUE,
    valor TEXT,
    tipo VARCHAR(20) DEFAULT 'string',
    descripcion VARCHAR(255),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ============================================
-- ÍNDICES PARA OPTIMIZACIÓN
-- ============================================
CREATE INDEX idx_usuarios_email ON usuarios(email);
CREATE INDEX idx_usuarios_rol ON usuarios(rol_id);
CREATE INDEX idx_mesas_estado ON mesas(estado);
CREATE INDEX idx_mesas_mesero ON mesas(mesero_id);
CREATE INDEX idx_cuentas_estado ON cuentas(estado);
CREATE INDEX idx_cuentas_mesa ON cuentas(mesa_id);
CREATE INDEX idx_pedidos_estado ON pedidos(estado);
CREATE INDEX idx_pedidos_destino ON pedidos(destino);
CREATE INDEX idx_pedidos_cuenta ON pedidos(cuenta_id);
CREATE INDEX idx_inventario_producto ON inventario(producto_id);
CREATE INDEX idx_movimientos_producto ON movimientos_inventario(producto_id);
CREATE INDEX idx_cierres_fecha ON cierres(fecha);
CREATE INDEX idx_actividad_usuario ON historial_actividad(usuario_id);
CREATE INDEX idx_actividad_fecha ON historial_actividad(created_at);

-- ============================================
-- DATOS INICIALES
-- ============================================

-- Roles del sistema
INSERT INTO roles (nombre, descripcion, permisos) VALUES
('administrador', 'Acceso total al sistema', '{"all": true}'),
('cajero', 'Gestión de caja y pagos', '{"cuentas": true, "pagos": true, "cierres": true, "reportes": true}'),
('mesero', 'Atención de mesas y pedidos', '{"mesas": true, "pedidos": true, "cuentas": ["ver"]}'),
('bartender', 'Preparación en barra', '{"pedidos": ["ver", "preparar"], "inventario": ["ver"]}'),
('cocina', 'Preparación en cocina', '{"pedidos": ["ver", "preparar"]}');

-- Usuario administrador por defecto (password: admin123)
INSERT INTO usuarios (nombre, email, password, rol_id) VALUES
('Administrador', 'admin@barcontrol.com', '$2b$10$rQZ8K.vJ9HhvZHxHqX8H8OQYnXhXvXhXvXhXvXhXvXhXvXhXvXhXv', 1);

-- Categorías de productos
INSERT INTO categorias_productos (nombre, descripcion, tipo) VALUES
('Cervezas', 'Cervezas nacionales e importadas', 'bebida'),
('Licores', 'Licores y destilados', 'bebida'),
('Cócteles', 'Cócteles y bebidas preparadas', 'bebida'),
('Refrescos', 'Bebidas sin alcohol', 'bebida'),
('Entradas', 'Botanas y entradas', 'comida'),
('Platos Fuertes', 'Platos principales', 'comida'),
('Postres', 'Postres y dulces', 'comida'),
('Insumos', 'Insumos de bar', 'insumo');

-- Productos de ejemplo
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
('PLA002', 'Tacos al Pastor (3 pzas)', 6, 85.00, 30.00, 'cocina');

-- Inventario inicial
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
(14, 30, 10, 'porcion');

-- Mesas iniciales
INSERT INTO mesas (numero, nombre, capacidad, ubicacion) VALUES
(1, 'Mesa 1', 4, 'interior'),
(2, 'Mesa 2', 4, 'interior'),
(3, 'Mesa 3', 6, 'interior'),
(4, 'Mesa 4', 2, 'interior'),
(5, 'Mesa 5', 4, 'terraza'),
(6, 'Mesa 6', 6, 'terraza'),
(7, 'Barra 1', 2, 'barra'),
(8, 'Barra 2', 2, 'barra');

-- Configuración inicial
INSERT INTO configuracion (clave, valor, tipo, descripcion) VALUES
('nombre_negocio', 'Mi Bar', 'string', 'Nombre del establecimiento'),
('porcentaje_iva', '16', 'number', 'Porcentaje de IVA'),
('propina_sugerida', '15', 'number', 'Porcentaje de propina sugerida'),
('moneda', 'MXN', 'string', 'Moneda del sistema'),
('hora_cierre', '02:00', 'string', 'Hora de cierre del establecimiento'),
('stock_alerta', '10', 'number', 'Umbral para alertas de stock bajo');

-- ============================================
-- PROCEDIMIENTOS ALMACENADOS
-- ============================================

DELIMITER //

-- Procedimiento para actualizar inventario al confirmar pedido
CREATE PROCEDURE actualizar_inventario_venta(
    IN p_producto_id INT,
    IN p_cantidad DECIMAL(10,2),
    IN p_usuario_id INT,
    IN p_pedido_id INT
)
BEGIN
    DECLARE v_stock_actual DECIMAL(10,2);
    
    SELECT stock_actual INTO v_stock_actual 
    FROM inventario WHERE producto_id = p_producto_id;
    
    UPDATE inventario 
    SET stock_actual = stock_actual - p_cantidad 
    WHERE producto_id = p_producto_id;
    
    INSERT INTO movimientos_inventario 
    (producto_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo, usuario_id, referencia_id)
    VALUES 
    (p_producto_id, 'venta', p_cantidad, v_stock_actual, v_stock_actual - p_cantidad, 
     'Venta por pedido', p_usuario_id, p_pedido_id);
END //

-- Procedimiento para calcular totales de cuenta
CREATE PROCEDURE calcular_total_cuenta(IN p_cuenta_id INT)
BEGIN
    DECLARE v_subtotal DECIMAL(10,2);
    DECLARE v_iva DECIMAL(5,2);
    
    SELECT COALESCE(valor, '16') INTO v_iva 
    FROM configuracion WHERE clave = 'porcentaje_iva';
    
    SELECT COALESCE(SUM(dp.subtotal), 0) INTO v_subtotal
    FROM pedidos p
    JOIN detalle_pedidos dp ON dp.pedido_id = p.id
    WHERE p.cuenta_id = p_cuenta_id AND p.estado != 'cancelado';
    
    UPDATE cuentas SET 
        subtotal = v_subtotal,
        impuestos = v_subtotal * (v_iva / 100),
        total = v_subtotal * (1 + v_iva / 100) + propina - descuento
    WHERE id = p_cuenta_id;
END //

-- Procedimiento para generar número de cuenta
CREATE PROCEDURE generar_numero_cuenta(OUT p_numero VARCHAR(20))
BEGIN
    SET p_numero = CONCAT('CNT-', DATE_FORMAT(NOW(), '%Y%m%d'), '-', 
                          LPAD((SELECT COALESCE(MAX(id), 0) + 1 FROM cuentas), 4, '0'));
END //

-- Procedimiento para generar número de pedido
CREATE PROCEDURE generar_numero_pedido(OUT p_numero VARCHAR(20))
BEGIN
    SET p_numero = CONCAT('PED-', DATE_FORMAT(NOW(), '%Y%m%d'), '-',
                          LPAD((SELECT COALESCE(MAX(id), 0) + 1 FROM pedidos), 4, '0'));
END //

DELIMITER ;

-- ============================================
-- TRIGGERS
-- ============================================

DELIMITER //

-- Trigger para actualizar estado de mesa al abrir cuenta
CREATE TRIGGER after_cuenta_insert
AFTER INSERT ON cuentas
FOR EACH ROW
BEGIN
    UPDATE mesas SET estado = 'ocupada', mesero_id = NEW.mesero_id
    WHERE id = NEW.mesa_id;
END //

-- Trigger para registrar actividad de login
CREATE TRIGGER after_usuario_update
AFTER UPDATE ON usuarios
FOR EACH ROW
BEGIN
    IF NEW.ultimo_acceso != OLD.ultimo_acceso THEN
        INSERT INTO historial_actividad (usuario_id, accion, entidad, entidad_id)
        VALUES (NEW.id, 'login', 'usuarios', NEW.id);
    END IF;
END //

DELIMITER ;

-- ============================================
-- VISTAS ÚTILES
-- ============================================

-- Vista de productos con stock
CREATE VIEW v_productos_stock AS
SELECT 
    p.id,
    p.codigo,
    p.nombre,
    p.precio,
    c.nombre as categoria,
    p.preparacion_en,
    p.disponible,
    i.stock_actual,
    i.stock_minimo,
    i.unidad_medida,
    CASE WHEN i.stock_actual <= i.stock_minimo THEN TRUE ELSE FALSE END as stock_bajo
FROM productos p
LEFT JOIN inventario i ON i.producto_id = p.id
LEFT JOIN categorias_productos c ON c.id = p.categoria_id;

-- Vista de mesas con estado actual
CREATE VIEW v_mesas_estado AS
SELECT 
    m.id,
    m.numero,
    m.nombre,
    m.capacidad,
    m.ubicacion,
    m.estado,
    m.mesero_id,
    u.nombre as mesero_nombre,
    c.id as cuenta_id,
    c.total as cuenta_total
FROM mesas m
LEFT JOIN usuarios u ON u.id = m.mesero_id
LEFT JOIN cuentas c ON c.mesa_id = m.id AND c.estado = 'abierta'
WHERE m.activa = TRUE;

-- Vista de pedidos pendientes para cocina/barra
CREATE VIEW v_pedidos_pendientes AS
SELECT 
    p.id,
    p.numero_pedido,
    p.destino,
    p.prioridad,
    p.estado,
    p.notas as notas_pedido,
    m.numero as mesa_numero,
    m.nombre as mesa_nombre,
    u.nombre as mesero,
    p.created_at,
    TIMESTAMPDIFF(MINUTE, p.created_at, NOW()) as minutos_espera
FROM pedidos p
JOIN mesas m ON m.id = p.mesa_id
JOIN usuarios u ON u.id = p.mesero_id
WHERE p.estado IN ('pendiente', 'en_preparacion')
ORDER BY p.prioridad DESC, p.created_at ASC;

-- Vista de resumen diario
CREATE VIEW v_resumen_diario AS
SELECT 
    DATE(c.cerrada_at) as fecha,
    COUNT(c.id) as total_cuentas,
    SUM(c.total) as total_ventas,
    SUM(c.pago_efectivo) as total_efectivo,
    SUM(c.pago_tarjeta) as total_tarjeta,
    SUM(c.propina) as total_propinas,
    AVG(c.total) as ticket_promedio
FROM cuentas c
WHERE c.estado = 'pagada'
GROUP BY DATE(c.cerrada_at);

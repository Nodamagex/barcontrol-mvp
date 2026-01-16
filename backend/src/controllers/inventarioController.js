const db = require('../config/database');

/**
 * Obtener todos los productos con stock
 * GET /api/inventario
 */
const getInventario = async (req, res) => {
    try {
        const { categoria_id, stock_bajo, disponible } = req.query;

        let query = `
            SELECT p.*, c.nombre as categoria, c.tipo as categoria_tipo,
                   i.stock_actual, i.stock_minimo, i.unidad_medida, i.ubicacion,
                   CASE WHEN i.stock_actual <= i.stock_minimo THEN TRUE ELSE FALSE END as stock_bajo
            FROM productos p
            LEFT JOIN categorias_productos c ON c.id = p.categoria_id
            LEFT JOIN inventario i ON i.producto_id = p.id
            WHERE 1=1
        `;
        const params = [];

        if (categoria_id) {
            query += ' AND p.categoria_id = ?';
            params.push(categoria_id);
        }
        if (stock_bajo === 'true') {
            query += ' AND i.stock_actual <= i.stock_minimo';
        }
        if (disponible !== undefined) {
            query += ' AND p.disponible = ?';
            params.push(disponible === 'true');
        }

        query += ' ORDER BY c.nombre, p.nombre';

        const [productos] = await db.execute(query, params);

        res.json({
            success: true,
            data: productos
        });

    } catch (error) {
        console.error('Error obteniendo inventario:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Obtener productos con stock bajo
 * GET /api/inventario/alertas
 */
const getAlertasStock = async (req, res) => {
    try {
        const [alertas] = await db.execute(`
            SELECT p.id, p.codigo, p.nombre, p.precio,
                   c.nombre as categoria,
                   i.stock_actual, i.stock_minimo, i.unidad_medida,
                   (i.stock_minimo - i.stock_actual) as deficit
            FROM productos p
            JOIN inventario i ON i.producto_id = p.id
            LEFT JOIN categorias_productos c ON c.id = p.categoria_id
            WHERE i.stock_actual <= i.stock_minimo
            ORDER BY deficit DESC
        `);

        res.json({
            success: true,
            data: alertas,
            count: alertas.length
        });

    } catch (error) {
        console.error('Error obteniendo alertas:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Obtener categorías de productos
 * GET /api/inventario/categorias
 */
const getCategorias = async (req, res) => {
    try {
        const [categorias] = await db.execute(`
            SELECT c.*, COUNT(p.id) as total_productos
            FROM categorias_productos c
            LEFT JOIN productos p ON p.categoria_id = c.id
            GROUP BY c.id
            ORDER BY c.nombre
        `);

        res.json({
            success: true,
            data: categorias
        });

    } catch (error) {
        console.error('Error obteniendo categorías:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Crear producto
 * POST /api/inventario/productos
 */
const createProducto = async (req, res) => {
    const connection = await db.getConnection();
    
    try {
        await connection.beginTransaction();

        const { codigo, nombre, descripcion, categoria_id, precio, costo, 
                preparacion_en, tiempo_preparacion, stock_inicial, stock_minimo, unidad_medida } = req.body;

        // Verificar código único
        if (codigo) {
            const [existing] = await connection.execute(
                'SELECT id FROM productos WHERE codigo = ?',
                [codigo]
            );
            if (existing.length > 0) {
                await connection.rollback();
                return res.status(400).json({
                    success: false,
                    message: 'El código ya existe.'
                });
            }
        }

        // Crear producto
        const [result] = await connection.execute(
            `INSERT INTO productos (codigo, nombre, descripcion, categoria_id, precio, costo, preparacion_en, tiempo_preparacion)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [codigo, nombre, descripcion, categoria_id, precio, costo || 0, preparacion_en || 'directo', tiempo_preparacion || 0]
        );

        const productoId = result.insertId;

        // Crear registro de inventario
        await connection.execute(
            `INSERT INTO inventario (producto_id, stock_actual, stock_minimo, unidad_medida)
             VALUES (?, ?, ?, ?)`,
            [productoId, stock_inicial || 0, stock_minimo || 5, unidad_medida || 'unidad']
        );

        // Registrar movimiento inicial si hay stock
        if (stock_inicial > 0) {
            await connection.execute(
                `INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo, usuario_id)
                 VALUES (?, 'entrada', ?, 0, ?, 'Stock inicial', ?)`,
                [productoId, stock_inicial, stock_inicial, req.user.id]
            );
        }

        await connection.commit();

        res.status(201).json({
            success: true,
            message: 'Producto creado correctamente.',
            data: { id: productoId }
        });

    } catch (error) {
        await connection.rollback();
        console.error('Error creando producto:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    } finally {
        connection.release();
    }
};

/**
 * Actualizar producto
 * PUT /api/inventario/productos/:id
 */
const updateProducto = async (req, res) => {
    try {
        const { id } = req.params;
        const { codigo, nombre, descripcion, categoria_id, precio, costo, 
                preparacion_en, tiempo_preparacion, disponible } = req.body;

        // Verificar que existe
        const [existing] = await db.execute(
            'SELECT id FROM productos WHERE id = ?',
            [id]
        );

        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Producto no encontrado.'
            });
        }

        // Verificar código único si se cambia
        if (codigo) {
            const [duplicate] = await db.execute(
                'SELECT id FROM productos WHERE codigo = ? AND id != ?',
                [codigo, id]
            );
            if (duplicate.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: 'El código ya existe en otro producto.'
                });
            }
        }

        await db.execute(
            `UPDATE productos SET 
                codigo = COALESCE(?, codigo),
                nombre = COALESCE(?, nombre),
                descripcion = COALESCE(?, descripcion),
                categoria_id = COALESCE(?, categoria_id),
                precio = COALESCE(?, precio),
                costo = COALESCE(?, costo),
                preparacion_en = COALESCE(?, preparacion_en),
                tiempo_preparacion = COALESCE(?, tiempo_preparacion),
                disponible = COALESCE(?, disponible)
             WHERE id = ?`,
            [codigo, nombre, descripcion, categoria_id, precio, costo, preparacion_en, tiempo_preparacion, disponible, id]
        );

        res.json({
            success: true,
            message: 'Producto actualizado correctamente.'
        });

    } catch (error) {
        console.error('Error actualizando producto:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Registrar entrada de inventario (reposición)
 * POST /api/inventario/:producto_id/entrada
 */
const registrarEntrada = async (req, res) => {
    const connection = await db.getConnection();
    
    try {
        await connection.beginTransaction();

        const { producto_id } = req.params;
        const { cantidad, motivo } = req.body;

        if (!cantidad || cantidad <= 0) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: 'La cantidad debe ser mayor a 0.'
            });
        }

        // Obtener stock actual
        const [inventario] = await connection.execute(
            'SELECT stock_actual FROM inventario WHERE producto_id = ?',
            [producto_id]
        );

        if (inventario.length === 0) {
            await connection.rollback();
            return res.status(404).json({
                success: false,
                message: 'Producto no encontrado en inventario.'
            });
        }

        const stockAnterior = inventario[0].stock_actual;
        const stockNuevo = stockAnterior + cantidad;

        // Actualizar inventario
        await connection.execute(
            'UPDATE inventario SET stock_actual = ? WHERE producto_id = ?',
            [stockNuevo, producto_id]
        );

        // Registrar movimiento
        await connection.execute(
            `INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo, usuario_id)
             VALUES (?, 'entrada', ?, ?, ?, ?, ?)`,
            [producto_id, cantidad, stockAnterior, stockNuevo, motivo || 'Reposición de stock', req.user.id]
        );

        await connection.commit();

        res.json({
            success: true,
            message: 'Entrada registrada correctamente.',
            data: {
                stock_anterior: stockAnterior,
                cantidad_agregada: cantidad,
                stock_nuevo: stockNuevo
            }
        });

    } catch (error) {
        await connection.rollback();
        console.error('Error registrando entrada:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    } finally {
        connection.release();
    }
};

/**
 * Registrar ajuste de inventario
 * POST /api/inventario/:producto_id/ajuste
 */
const registrarAjuste = async (req, res) => {
    const connection = await db.getConnection();
    
    try {
        await connection.beginTransaction();

        const { producto_id } = req.params;
        const { stock_nuevo, motivo } = req.body;

        if (stock_nuevo === undefined || stock_nuevo < 0) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: 'El stock debe ser un número válido.'
            });
        }

        // Obtener stock actual
        const [inventario] = await connection.execute(
            'SELECT stock_actual FROM inventario WHERE producto_id = ?',
            [producto_id]
        );

        if (inventario.length === 0) {
            await connection.rollback();
            return res.status(404).json({
                success: false,
                message: 'Producto no encontrado en inventario.'
            });
        }

        const stockAnterior = inventario[0].stock_actual;
        const diferencia = stock_nuevo - stockAnterior;

        // Actualizar inventario
        await connection.execute(
            'UPDATE inventario SET stock_actual = ? WHERE producto_id = ?',
            [stock_nuevo, producto_id]
        );

        // Registrar movimiento
        await connection.execute(
            `INSERT INTO movimientos_inventario (producto_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo, usuario_id)
             VALUES (?, 'ajuste', ?, ?, ?, ?, ?)`,
            [producto_id, Math.abs(diferencia), stockAnterior, stock_nuevo, motivo || 'Ajuste de inventario', req.user.id]
        );

        await connection.commit();

        res.json({
            success: true,
            message: 'Ajuste registrado correctamente.',
            data: {
                stock_anterior: stockAnterior,
                diferencia,
                stock_nuevo
            }
        });

    } catch (error) {
        await connection.rollback();
        console.error('Error registrando ajuste:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    } finally {
        connection.release();
    }
};

/**
 * Obtener historial de movimientos de un producto
 * GET /api/inventario/:producto_id/movimientos
 */
const getMovimientos = async (req, res) => {
    try {
        const { producto_id } = req.params;
        const { limite } = req.query;

        let query = `
            SELECT m.*, u.nombre as usuario_nombre, p.nombre as producto_nombre
            FROM movimientos_inventario m
            LEFT JOIN usuarios u ON u.id = m.usuario_id
            JOIN productos p ON p.id = m.producto_id
            WHERE m.producto_id = ?
            ORDER BY m.created_at DESC
        `;

        if (limite) {
            query += ` LIMIT ${parseInt(limite)}`;
        }

        const [movimientos] = await db.execute(query, [producto_id]);

        res.json({
            success: true,
            data: movimientos
        });

    } catch (error) {
        console.error('Error obteniendo movimientos:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

/**
 * Actualizar configuración de stock (mínimo, ubicación)
 * PATCH /api/inventario/:producto_id/config
 */
const updateConfigStock = async (req, res) => {
    try {
        const { producto_id } = req.params;
        const { stock_minimo, unidad_medida, ubicacion } = req.body;

        await db.execute(
            `UPDATE inventario SET 
                stock_minimo = COALESCE(?, stock_minimo),
                unidad_medida = COALESCE(?, unidad_medida),
                ubicacion = COALESCE(?, ubicacion)
             WHERE producto_id = ?`,
            [stock_minimo, unidad_medida, ubicacion, producto_id]
        );

        res.json({
            success: true,
            message: 'Configuración actualizada.'
        });

    } catch (error) {
        console.error('Error actualizando config:', error);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor.'
        });
    }
};

module.exports = {
    getInventario,
    getAlertasStock,
    getCategorias,
    createProducto,
    updateProducto,
    registrarEntrada,
    registrarAjuste,
    getMovimientos,
    updateConfigStock
};

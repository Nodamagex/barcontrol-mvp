/**
 * Script para inicializar usuarios por defecto
 * Ejecutar: node src/scripts/initAdmin.js
 */

require('dotenv').config();
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');

async function initializeUsers() {
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        port: process.env.DB_PORT || 3306,
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'barcontrol'
    });

    try {
        console.log('🔧 Inicializando usuarios por defecto...\n');

        const users = [
            { nombre: 'Administrador', email: 'admin@barcontrol.com', password: 'admin123', rol_id: 1 },
            { nombre: 'Cajero Demo', email: 'cajero@barcontrol.com', password: 'cajero123', rol_id: 2 },
            { nombre: 'Mesero Demo', email: 'mesero@barcontrol.com', password: 'mesero123', rol_id: 3 },
            { nombre: 'Bartender Demo', email: 'bartender@barcontrol.com', password: 'bartender123', rol_id: 4 },
            { nombre: 'Cocina Demo', email: 'cocina@barcontrol.com', password: 'cocina123', rol_id: 5 }
        ];

        for (const user of users) {
            // Verificar si ya existe
            const [existing] = await connection.execute(
                'SELECT id FROM usuarios WHERE email = ?',
                [user.email]
            );

            if (existing.length > 0) {
                // Actualizar contraseña
                const hashedPassword = await bcrypt.hash(user.password, 10);
                await connection.execute(
                    'UPDATE usuarios SET password = ? WHERE email = ?',
                    [hashedPassword, user.email]
                );
                console.log(`✅ Actualizado: ${user.email}`);
            } else {
                // Crear usuario
                const hashedPassword = await bcrypt.hash(user.password, 10);
                await connection.execute(
                    'INSERT INTO usuarios (nombre, email, password, rol_id) VALUES (?, ?, ?, ?)',
                    [user.nombre, user.email, hashedPassword, user.rol_id]
                );
                console.log(`✅ Creado: ${user.email}`);
            }
        }

        console.log('\n🎉 Usuarios inicializados correctamente!\n');
        console.log('Credenciales de acceso:');
        console.log('─────────────────────────────────────');
        users.forEach(u => {
            console.log(`  ${u.nombre.padEnd(18)} | ${u.email.padEnd(25)} | ${u.password}`);
        });
        console.log('─────────────────────────────────────\n');

    } catch (error) {
        console.error('❌ Error:', error.message);
    } finally {
        await connection.end();
    }
}

initializeUsers();

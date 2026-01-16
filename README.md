# 🍺 BarControl MVP

## Sistema Web de Gestión Integral para Bares

Sistema completo para gestionar operaciones diarias de un bar: inventario, pedidos, cuentas, mesas, personal y cierres.

---

## 🛠️ Stack Tecnológico

- **Frontend:** Angular 17 + Angular Material
- **Backend:** Node.js + Express
- **Base de Datos:** MySQL
- **Autenticación:** JWT con RBAC

---

## 📁 Estructura del Proyecto

```
BarControl/
├── backend/                 # API REST con Express
│   ├── src/
│   │   ├── config/         # Configuración DB y JWT
│   │   ├── controllers/    # Controladores de rutas
│   │   ├── middleware/     # Auth, roles, validación
│   │   ├── models/         # Modelos de datos
│   │   ├── routes/         # Definición de rutas
│   │   └── services/       # Lógica de negocio
│   └── package.json
├── frontend/               # Angular App
│   └── barcontrol/
└── database/               # Scripts SQL
    └── schema.sql
```

---

## 🚀 Instalación

### 1. Base de Datos
```bash
# Importar esquema en MySQL/phpMyAdmin
mysql -u root -p < database/schema.sql
```

### 2. Backend
```bash
cd backend
npm install
cp .env.example .env  # Configurar variables de entorno
npm run dev
```

### 3. Frontend
```bash
cd frontend/barcontrol
npm install
ng serve
```

---

## 🔐 Roles del Sistema

| Rol | Permisos |
|-----|----------|
| **Administrador** | Acceso total, gestión de usuarios, cierres |
| **Cajero** | Cuentas, pagos, cierres de caja |
| **Mesero** | Mesas, pedidos, cuentas (solo ver) |
| **Bartender/Cocina** | Ver y gestionar pedidos asignados |

---

## 📱 Características MVP

- ✅ Autenticación JWT con roles
- ✅ Gestión de mesas y estados
- ✅ Sistema de pedidos a cocina/barra
- ✅ Control de cuentas y pagos
- ✅ Inventario con alertas de stock
- ✅ Cierres diarios y cuadre de caja
- ✅ Gestión de empleados

---

## 🎨 Credenciales por Defecto

```
Admin: admin@barcontrol.com / admin123
Cajero: cajero@barcontrol.com / cajero123
Mesero: mesero@barcontrol.com / mesero123
```

---

## 📄 Licencia

MIT License - Proyecto MVP para gestión de bares.

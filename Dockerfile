# ============================================
# BarControl MVP - Dockerfile Unificado
# ============================================

# Etapa 1: Construir Frontend
FROM node:20-alpine AS frontend-build

WORKDIR /app/frontend

# Copiar archivos de dependencias del frontend
COPY frontend/barcontrol/package*.json ./

# Instalar dependencias
RUN npm ci

# Copiar código fuente del frontend
COPY frontend/barcontrol/ ./

# Construir para producción
RUN npm run build

# ============================================
# Etapa 2: Backend + Frontend servido
# ============================================
FROM node:20-alpine AS production

WORKDIR /app

# Copiar archivos de dependencias del backend
COPY backend/package*.json ./

# Instalar solo dependencias de producción
RUN npm ci --only=production

# Copiar código fuente del backend
COPY backend/src ./src

# Copiar frontend construido
COPY --from=frontend-build /app/frontend/dist/barcontrol/browser ./frontend-dist

# Variables de entorno por defecto
ENV NODE_ENV=production
ENV PORT=3000

# Exponer puerto
EXPOSE 3000

# Comando de inicio
CMD ["node", "src/server.js"]

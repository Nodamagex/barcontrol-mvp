FROM node:18-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Servidor de producción
FROM node:18-alpine AS production

WORKDIR /app

RUN npm install -g serve

COPY --from=build /app/dist/barcontrol/browser ./dist

EXPOSE 3000

CMD ["serve", "-s", "dist", "-l", "3000"]

FROM node:18-alpine

WORKDIR /app

# Copiar package.json primero para cachear dependencias
COPY package*.json ./

RUN npm ci --only=production

# Copiar el resto del código
COPY . .

EXPOSE 3000

CMD ["node", "src/server.js"]

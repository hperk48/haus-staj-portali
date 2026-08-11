FROM node:20-alpine

# Chromium'u ve gerekli sistem kütüphanelerini Alpine'in kendi paket yöneticisiyle kur
RUN apk add --no-cache \
    chromium \
    nss \
    freetype \
    harfbuzz \
    ca-certificates \
    ttf-freefont

# Puppeteer'a kendi Chromium'unu indirmemesini söylüyoruz, sistem paketini kullanacak
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

WORKDIR /app

COPY package*.json ./
RUN npm install --production

COPY . .

EXPOSE 3000

CMD ["node", "server.js"]
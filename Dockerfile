# Chromium and its fonts come with the Playwright image.
FROM mcr.microsoft.com/playwright:v1.65.2-noble

WORKDIR /app
ENV NODE_ENV=production \
    PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 \
    DB_PATH=/app/data/socials.db \
    PORT=8080

COPY package*.json ./
RUN npm ci --ignore-scripts
COPY . .

# The SQLite file (posts, overrides, rotations) and generated photos live in DB_PATH's
# folder: mount persistent storage there. On Azure App Service, DB_PATH=/home/data/socials.db.
VOLUME ["/app/data"]
EXPOSE 8080

CMD ["npm", "start"]

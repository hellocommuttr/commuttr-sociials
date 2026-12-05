# Chromium and its fonts come with the Playwright image.
FROM mcr.microsoft.com/playwright:v1.65.2-noble

WORKDIR /app
ENV NODE_ENV=production \
    PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 \
    DB_PATH=/app/data/socials.db

COPY package*.json ./
RUN npm ci --ignore-scripts
COPY . .

# The SQLite file (posts, overrides, rotations) lives here: mount a volume so it survives redeploys.
VOLUME ["/app/data"]

CMD ["npm", "start"]

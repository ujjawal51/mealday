FROM node:22-bookworm-slim AS cards
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends imagemagick && rm -rf /var/lib/apt/lists/*
COPY scripts/thumbnails.sh ./
COPY dist/recipes ./dist/recipes
RUN sh thumbnails.sh

FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY server ./server
COPY dist ./dist
COPY --from=cards /app/dist/thumbs ./dist/thumbs
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
USER node
EXPOSE 3000
CMD ["node", "server/index.mjs"]

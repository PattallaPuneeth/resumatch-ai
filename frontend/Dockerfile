FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
# Next.js writes the Content-Security-Policy into the build, so the public file-storage address must be known here
ARG S3_PUBLIC_ENDPOINT=
ENV S3_PUBLIC_ENDPOINT=$S3_PUBLIC_ENDPOINT
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine AS runner

WORKDIR /app

RUN apk upgrade --no-cache

ENV NODE_ENV=production \
    PORT=3000

COPY package*.json ./
COPY next.config.mjs ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public

RUN chown -R node:node /app

USER node

EXPOSE 3000

CMD ["npx", "next", "start", "-p", "3000"]

# --- Stage 1: Build ---
FROM node:22-slim AS builder
WORKDIR /app

COPY package*.json ./
# Use --legacy-peer-deps to ignore the Zod version conflict we saw earlier
RUN npm install

# Install pnpm so the Mastra CLI can use it during the build step
# (mastra build detects pnpm-lock.yaml and runs pnpm install internally)
RUN npm install -g pnpm

COPY . .

# CRITICAL: You must run the build to generate .mastra/output/index.mjs
RUN npx mastra build

# --- Stage 2: Production ---
FROM node:22-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4111
# Set HOME to /tmp so os.homedir() resolves to /tmp — devcert and other tools
# that use os.homedir() will write to /tmp/.config (always writable) instead of
# /home/mastra/.config which can be read-only in AKS with restrictive security contexts
ENV HOME=/tmp
ENV XDG_CONFIG_HOME=/tmp/.config

# Postgres Connection (Hardcoded per your request for now)
ENV PGHOST=fintlkr-dev-pgr.postgres.database.azure.com
ENV PGUSER=psqladmin
ENV PGPORT=5432
ENV PGDATABASE=mastra
ENV PGPASSWORD=fintlk@rPsg0*123dev
ENV DATABASE_URL=postgresql://psqladmin:fintlk%40rPsg0*123dev@fintlkr-dev-pgr.postgres.database.azure.com:5432/mastra?sslmode=require

# Qdrant (Internal Docker network name)
ENV QDRANT_URL=http://fintalkr-dev-qdrant:6333
ENV QDRANT_COLLECTION=documents

# Azure OpenAI (Hardcoded per your request for now)
ENV AZURE_RESOURCE_NAME=subsidisedopenai-instance
ENV AZURE_API_KEY=fb2699902c32472da72d5d393ec6fc5d


# ... rest of your ENVs ...

# Fix permissions on the app directory
RUN groupadd -r nodejs && useradd -m -r -g nodejs mastra

# 2. Copy the build output from the builder stage
# We copy the entire .mastra folder
COPY --from=builder /app/.mastra /app/.mastra
COPY --from=builder /app/node_modules /app/node_modules
COPY --from=builder /app/package.json /app/package.json

# 3. Fix permissions on the app directory
RUN chown -R mastra:nodejs /app

#USER mastra
EXPOSE 4111

# Run node directly — avoids npm and any "missing script" issues
CMD ["node", "/app/.mastra/output/index.mjs"]

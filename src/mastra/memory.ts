import { Memory } from '@mastra/memory';
import { PostgresStore } from '@mastra/pg';
import { QdrantVector } from '@mastra/qdrant';

import { createAzure } from '@ai-sdk/azure';

// @ai-sdk/azure v2+ hardcodes /v1/ into the URL path regardless of baseURL,
// producing .../deployments/v1/chat/completions instead of .../deployments/{model}/chat/completions.
// The fetch wrapper extracts the deployment name from the request body and rewrites the URL.
export const azure = createAzure({
  baseURL: 'https://subsidisedopenai-instance.openai.azure.com/openai/deployments',
  apiKey: process.env.AZURE_API_KEY,
  apiVersion: '2024-12-01-preview',
  fetch: async (url, options) => {
    const urlStr = String(url);
    const bodyText =
      options?.body && typeof options.body === 'string'
        ? options.body
        : options?.body && Buffer.isBuffer(options.body)
        ? options.body.toString('utf8')
        : undefined;
    const body = bodyText ? JSON.parse(bodyText) : {};
    const deployment = body.deployment ?? body.model ?? 'gpt-4.1';

    const rewrittenUrl = urlStr.includes('/v1/') ? urlStr.replace('/v1/', `/${deployment}/`) : urlStr;
    return globalThis.fetch(rewrittenUrl, options as RequestInit);
  },
});

export const storage = new PostgresStore({
  id: 'main-postgres-store',
  connectionString: process.env.DATABASE_URL,
});

export const qdrantStore = new QdrantVector({
  id: 'qdrant-store',
  url: process.env.QDRANT_URL,
});

export const azureEmbeddings = azure.embedding('text-embedding-3-small');

export const memory = new Memory({
  storage,
  vector: qdrantStore,
  embedder: azureEmbeddings,
});

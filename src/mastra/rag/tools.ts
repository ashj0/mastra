import { createVectorQueryTool } from '@mastra/rag';
import { azureEmbeddings, qdrantStore } from '../memory';
import { INDEX_NAME } from './ingest';

/**
 * Tool that agents use to query the Qdrant knowledge base.
 * Embeds the question, performs similarity search, and returns relevant context.
 */
export const ragQueryTool = createVectorQueryTool({
  id: 'rag-query',
  description:
    'Search the knowledge base for relevant information. Use this whenever answering a question that may require retrieved context from ingested documents.',
  indexName: INDEX_NAME,
  model: azureEmbeddings,
  vectorStore: qdrantStore,
  includeSources: true,
});

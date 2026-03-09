import { createTool } from '@mastra/core/tools';
import { createVectorQueryTool, createGraphRAGTool } from '@mastra/rag';
import { azureEmbeddings, qdrantStore } from '../memory';
import { INDEX_NAME } from './ingest';
import { getRequestOwnerId, mergeFilterWithOwner } from './ownership';

const baseVectorQueryTool = createVectorQueryTool({
  id: 'rag-query',
  description:
    'Search the knowledge base for relevant information. Use this whenever answering a question that may require retrieved context from ingested documents.',
  indexName: INDEX_NAME,
  model: azureEmbeddings,
  vectorStore: qdrantStore,
  includeSources: true,
  enableFilter: true,
});

export const ragQueryTool = createTool({
  id: baseVectorQueryTool.id,
  description: baseVectorQueryTool.description,
  inputSchema: baseVectorQueryTool.inputSchema,
  outputSchema: baseVectorQueryTool.outputSchema,
  execute: async (inputData, context) => {
    const ownerId = getRequestOwnerId(context);
    if (!ownerId) {
      throw new Error('Missing user identity (userId) in request context when querying ragAgent.');
    }

    const existingFilter = context?.requestContext?.get('filter') ?? inputData.filter;
    const mergedFilter = mergeFilterWithOwner(existingFilter, ownerId);

    context?.requestContext?.set('filter', mergedFilter);

    return baseVectorQueryTool.execute(inputData, context);
  },
});
const baseGraphRagTool = createGraphRAGTool({
  id: 'graph-rag-query',
  description:
    'Explore related knowledge with graph-based retrieval when you need to capture relationships that span multiple documents.',
  indexName: INDEX_NAME,
  model: azureEmbeddings,
  vectorStore: qdrantStore,
  includeSources: true,
  enableFilter: true,
});

export const graphRagTool = createTool({
  id: baseGraphRagTool.id,
  description: baseGraphRagTool.description,
  inputSchema: baseGraphRagTool.inputSchema,
  outputSchema: baseGraphRagTool.outputSchema,
  execute: async (inputData, context) => {
    const ownerId = getRequestOwnerId(context);
    if (!ownerId) {
      throw new Error('Missing user identity (userId) in request context when querying ragAgent.');
    }

    const existingFilter = context?.requestContext?.get('filter') ?? inputData.filter;
    const mergedFilter = mergeFilterWithOwner(existingFilter, ownerId);

    context?.requestContext?.set('filter', mergedFilter);

    return baseGraphRagTool.execute(inputData, context);
  },
});

import { Mastra } from '@mastra/core';
import { Agent } from '@mastra/core/agent';
import { azure, storage, qdrantStore, memory } from './memory';
import { sheetAgent } from './agents/sheet-agent';
import { ragAgent } from './agents/rag-agent';
import { visionOcrAgent } from './agents/vision-ocr-agent';


// Agents
const azureAgent = new Agent({
  id: 'azure-agent',
  name: 'Azure Assistant',
  model: azure('gpt-4.1'),
  instructions: 'You are a helpful assistant.',
  memory,
});

// Main Mastra Instance
export const mastra = new Mastra({
  storage,
  vectors: { qdrant: qdrantStore },
  agents: { azureAgent, sheetAgent, ragAgent, visionOcrAgent },
});

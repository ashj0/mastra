import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { ingestText, ingestWebPage, ingestPDF, ingestCSV } from './ingest';
import { getRequestOwnerId } from './ownership';

/**
 * Tool that allows ingesting documents into the Qdrant knowledge base.
 * Supports plain text, web page URLs, PDF URLs, and raw CSV data.
 */
export const ingestTool = createTool({
  id: 'ingest-document',
  description:
    'Ingest a document into the knowledge base. Supports plain text, a web page URL, a PDF URL, or raw CSV data.',
  inputSchema: z.object({
    type: z
      .enum(['text', 'url', 'pdf', 'csv'])
      .describe('Type of content: "text" for plain text, "url" for a web page, "pdf" for a PDF URL, "csv" for CSV data'),
    content: z.string().describe('The text/CSV content, or the URL to fetch'),
    source: z.string().optional().describe('Optional label for the source (e.g. document title or URL)'),
    metadata: z
      .record(z.string(), z.string())
      .optional()
      .describe('Optional key/value metadata to attach to all chunks'),
    transactionId: z
      .string()
      .optional()
      .describe('Optional transaction identifier to tag each chunk for tracing purposes'),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    message: z.string(),
  }),
  execute: async (input, context) => {
    const { type, content, source, metadata = {}, transactionId } = input;
    const providedMetadata = { ...(source ? { source } : {}), ...metadata };
    const { createdBy: metadataCreatedBy, transactionId: metadataTransactionId, ...restMetadata } = providedMetadata;
    const ownerId = getRequestOwnerId(context) ?? metadataCreatedBy;
    if (!ownerId) {
      const message =
        'Missing createdBy information. Set userId in the request context or pass createdBy via metadata.';
      throw new Error(message);
    }
    const resolvedTransactionId = transactionId ?? metadataTransactionId;
    const finalMetadata = {
      ...restMetadata,
      createdBy: ownerId,
      ...(resolvedTransactionId ? { transactionId: resolvedTransactionId } : {}),
    };

    try {
      switch (type) {
        case 'text':
          await ingestText(content, finalMetadata);
          break;
        case 'url':
          await ingestWebPage(content, finalMetadata);
          break;
        case 'pdf':
          await ingestPDF(content, finalMetadata);
          break;
        case 'csv':
          await ingestCSV(content, finalMetadata);
          break;
      }
      return { success: true, message: `Successfully ingested ${type}: ${source ?? content.slice(0, 60)}` };
    } catch (err: any) {
      const message = `Ingestion failed: ${err?.message ?? String(err)}`;
      console.error('[ingest-tool]', message, err);
      return { success: false, message };
    }
  },
});

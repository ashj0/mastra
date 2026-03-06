import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { ingestText, ingestWebPage, ingestPDF, ingestCSV } from './ingest';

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
  }),
  outputSchema: z.object({
    success: z.boolean(),
    message: z.string(),
  }),
  execute: async (context) => {
    const { type, content, source, metadata = {} } = context;
    const meta = { ...(source ? { source } : {}), ...metadata };

    try {
      switch (type) {
        case 'text':
          await ingestText(content, meta);
          break;
        case 'url':
          await ingestWebPage(content, meta);
          break;
        case 'pdf':
          await ingestPDF(content, meta);
          break;
        case 'csv':
          await ingestCSV(content, meta);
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

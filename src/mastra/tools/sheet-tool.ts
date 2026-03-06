import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { parseCSV } from './sheet-parser.js';

export const sheetTool = createTool({
  id: 'fetch-sheet-csv',
  description: 'Fetch a public Google Sheet (CSV export URL) and return rows as JSON',
  inputSchema: z.object({
    csvUrl: z.string().url().describe('Public CSV export URL for a Google Sheet'),
  }),
  outputSchema: z.array(z.record(z.string(), z.string())),
  execute: async (inputData) => {
    const { csvUrl } = inputData;
    const res = await fetch(csvUrl);
    if (!res.ok) throw new Error(`Failed to fetch sheet: ${res.status} ${res.statusText}`);
    const text = await res.text();

    const parsed = parseCSV(text);
    if (parsed.length === 0) return [];
    const headers = parsed[0].map((h) => h.trim());
    const rows = parsed.slice(1).map((cols) => {
      const obj: Record<string, string> = {};
      for (let i = 0; i < headers.length; i++) {
        obj[headers[i] || `col_${i}`] = (cols[i] ?? '').trim();
      }
      return obj;
    });

    return rows;
  },
});

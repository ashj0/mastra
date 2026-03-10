import { MDocument } from '@mastra/rag';
import { embedMany } from 'ai';
import { azureEmbeddings, qdrantStore } from '../memory';
import { visionOcrPdfToMarkdown } from '../vision/vision-ocr';

export const INDEX_NAME = process.env.QDRANT_COLLECTION ?? 'documents';
const EMBEDDING_DIMENSION = 1536; // text-embedding-3-small default

/**
 * Creates the Qdrant collection if it doesn't already exist.
 * Safe to call multiple times.
 */
export async function ensureIndex(): Promise<void> {
  try {
    await qdrantStore.createIndex({
      indexName: INDEX_NAME,
      dimension: EMBEDDING_DIMENSION,
    });
  } catch (err: any) {
    // Qdrant returns a conflict error if the collection already exists — ignore it
    if (!err?.message?.includes('already exists') && !(err?.status === 409)) {
      throw err;
    }
  }
}

/** Embed an array of text chunks and upsert into Qdrant */
async function embedAndUpsert(
  chunks: Array<{ text: string; metadata?: Record<string, any> }>,
): Promise<void> {
  if (chunks.length === 0) return;

  const { embeddings } = await embedMany({
    model: azureEmbeddings,
    values: chunks.map((c) => c.text),
  });

  await qdrantStore.upsert({
    indexName: INDEX_NAME,
    vectors: embeddings,
    metadata: chunks.map((c) => ({ text: c.text, ...c.metadata })),
  });
}

/** Ingest plain text (e.g. financial reports, transcripts) */
export async function ingestText(
  text: string,
  metadata: Record<string, any> = {},
): Promise<void> {
  await ensureIndex();
  const doc = MDocument.fromText(text, metadata);
  const chunks = await doc.chunk({ strategy: 'recursive', maxSize: 512, overlap: 64 });
  await embedAndUpsert(
    chunks.map((c) => ({
      text: c.text,
      metadata: finalizeChunkMetadata(metadata, c.metadata),
    })),
  );
}

/** Ingest a web page by URL — fetches HTML and strips to readable text */
export async function ingestWebPage(
  url: string,
  metadata: Record<string, any> = {},
): Promise<void> {
  await ensureIndex();
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  const html = await res.text();
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  const doc = MDocument.fromText(text, { source: url, type: 'html', ...metadata });
  const chunks = await doc.chunk({ strategy: 'recursive', maxSize: 512, overlap: 64 });
  await embedAndUpsert(
    chunks.map((c) => ({
      text: c.text,
      metadata: finalizeChunkMetadata({ source: url, ...metadata }, c.metadata),
    })),
  );
}

/** Ingest a PDF from a URL */
export async function ingestPDF(
  url: string,
  metadata: Record<string, any> = {},
): Promise<void> {
  await ensureIndex();
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch PDF ${url}: ${res.status}`);
  const arrayBuffer = await res.arrayBuffer();
  const markdown = await visionOcrPdfToMarkdown(new Uint8Array(arrayBuffer));
  if (!markdown.trim()) {
    throw new Error(`Vision OCR returned no text for ${url}`);
  }
  const doc = MDocument.fromText(markdown, { source: url, type: 'pdf', ...metadata });
  const chunks = await doc.chunk({ strategy: 'recursive', maxSize: 512, overlap: 64 });
  await embedAndUpsert(
    chunks.map((c) => ({
      text: c.text,
      metadata: finalizeChunkMetadata({ source: url, type: 'pdf', ...metadata }, c.metadata),
    })),
  );
}

/** Ingest CSV financial data — each row becomes a searchable chunk */
export async function ingestCSV(
  csvText: string,
  metadata: Record<string, any> = {},
): Promise<void> {
  await ensureIndex();
  const doc = MDocument.fromText(csvText, { type: 'csv', ...metadata });
  const chunks = await doc.chunk({ strategy: 'character', maxSize: 1024, overlap: 128 });
  await embedAndUpsert(
    chunks.map((c) => ({
      text: c.text,
      metadata: finalizeChunkMetadata({ type: 'csv', ...metadata }, c.metadata),
    })),
  );
}

function finalizeChunkMetadata(
  baseMetadata: Record<string, any>,
  chunkMetadata: Record<string, any> = {},
): Record<string, any> {
  const merged = { ...baseMetadata, ...chunkMetadata };
  const owner = baseMetadata.createdBy ?? merged.createdBy;
  if (!owner) {
    throw new Error('Missing createdBy metadata on chunk');
  }
  const result: Record<string, any> = { ...merged, createdBy: owner };
  if (baseMetadata.transactionId) {
    result.transactionId = baseMetadata.transactionId;
  }
  return result;
}

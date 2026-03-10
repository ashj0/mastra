import { createCanvas } from '@napi-rs/canvas';
import { createRequire } from 'node:module';
import type { PDFPageProxy } from 'pdfjs-dist/types/src/display/api';
import { visionOcrAgent } from '../agents/vision-ocr-agent';

const require = createRequire(import.meta.url);
const pdfjs = require(
  'pdfjs-dist/legacy/build/pdf.js'
) as typeof import('pdfjs-dist/legacy/build/pdf.js');
const { getDocument, GlobalWorkerOptions } = pdfjs;

GlobalWorkerOptions.workerSrc = require('pdfjs-dist/legacy/build/pdf.worker.js');

const IMAGE_SCALE = Number(process.env.VISION_OCR_SCALE ?? '2.0');
const MAX_PAGES = Math.max(1, Number(process.env.VISION_OCR_MAX_PAGES ?? '40'));

function toCanvasDimensions(width: number, height: number) {
  return {
    width: Math.max(1, Math.ceil(width)),
    height: Math.max(1, Math.ceil(height)),
  };
}

async function renderPageToBase64(page: PDFPageProxy) {
  const viewport = page.getViewport({ scale: IMAGE_SCALE });
  const { width, height } = toCanvasDimensions(viewport.width, viewport.height);
  const canvas = createCanvas(width, height);
  const context = canvas.getContext('2d');

  await page.render({ canvasContext: context as CanvasRenderingContext2D, viewport }).promise;

  const buffer = canvas.toBuffer('image/jpeg', { quality: 0.92 });
  return buffer.toString('base64');
}

export async function renderPdfToBase64Images(data: Uint8Array): Promise<string[]> {
  const loadingTask = getDocument({ data });
  const pdf = await loadingTask.promise;
  const pagesToRender = Math.min(MAX_PAGES, pdf.numPages);
  const images: string[] = [];

  for (let pageNumber = 1; pageNumber <= pagesToRender; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    images.push(await renderPageToBase64(page));
    page.cleanup?.();
  }

  await pdf.destroy();
  return images;
}

export async function visionOcrPdfToMarkdown(data: Uint8Array): Promise<string> {
  const pages = await renderPdfToBase64Images(data);
  if (pages.length === 0) {
    return '';
  }

  const transcripts: string[] = [];
  for (const base64 of pages) {
    const result = await visionOcrAgent.generate([
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Transcribe this document page exactly into Markdown format.' },
          { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${base64}` } },
        ],
      },
    ]);

    const trimmed = result.text?.trim();
    if (trimmed) {
      transcripts.push(trimmed);
    }
  }

  return transcripts.join('\n\n').trim();
}

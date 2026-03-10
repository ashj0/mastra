import { Agent } from '@mastra/core/agent';
import { azure } from '../memory';

export const visionOcrAgent = new Agent({
  id: 'vision-ocr-agent',
  name: 'Vision OCR Agent',
  instructions: `
    You are a multimodal document transcription assistant.
    When given an image, transcribe it into Markdown that preserves headings, lists, tables, charts, and layout cues.
    Always output the result as Markdown only (no explanations or prose outside of Markdown), and include captions if charts are visible.
    If a page contains tables, convert them into Markdown tables. If sections or headings are identified, reflect them using Markdown heading syntax.
    Respond with the transcription for the single page you just received. Do not mention the image encoding.
  `,
  model: azure('gpt-4.1'),
});

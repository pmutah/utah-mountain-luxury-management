import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import { buildPublicConditions } from '../../_lib/platform/public-conditions';
import {
  buildPublicKnowledgeBrief,
  conciergeSystemPrompt,
  localConciergeReply,
  readConciergeBody,
  sanitizeConciergeReply,
  toConciergeConditions,
  type ConciergeConditions,
  type ConciergeHistoryTurn,
} from '../../../src/lib/public-concierge';

/**
 * The public guide modules are shared with the browser app. The functions project has no DOM lib,
 * and those modules only touch `document` behind a runtime guard. This ambient shape lets the
 * edge build typecheck the shared import without pulling DOM into the worker.
 */
declare global {
  interface HTMLElement {
    setAttribute(name: string, value: string): void;
  }
  interface HTMLLinkElement {
    rel: string;
    href: string;
  }
  var document: {
    title: string;
    head: { appendChild(node: unknown): void };
    querySelector(selector: string): HTMLElement | null;
    createElement(tag: 'link'): HTMLLinkElement;
    createElement(tag: string): HTMLElement;
  };
}

/**
 * Public pre-booking concierge.
 *
 * A guest with no cookie can ask Nora about the houses. There is no ledger and no entry code in this
 * file. A missing model key, a timeout, or a bad upstream response still returns the local guide.
 */

type Env = {
  XAI_API_KEY?: string;
  GEMINI_API_KEY?: string;
};

const LLM_MS = 12_000;
const CONDITIONS_MS = 4_000;
const XAI_MODELS = ['grok-4-fast-non-reasoning', 'grok-3-mini'] as const;
const GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash'] as const;

const recentModels: number[] = [];

function allowModel(): boolean {
  const now = Date.now();
  while (recentModels.length > 0 && now - (recentModels[0] ?? 0) > 60_000) recentModels.shift();
  if (recentModels.length >= 20) return false;
  recentModels.push(now);
  return true;
}

function boundedFetch(limitMs: number): typeof fetch {
  return (input, init) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), limitMs);
    return fetch(input, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
  };
}

async function loadConditions(): Promise<ConciergeConditions | null> {
  try {
    const payload = await buildPublicConditions(boundedFetch(CONDITIONS_MS));
    return toConciergeConditions(payload);
  } catch {
    return null;
  }
}

function messageText(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (!Array.isArray(value)) return '';
  return value
    .map((part) => {
      if (typeof part === 'string') return part;
      if (part && typeof part === 'object' && 'text' in part && typeof part.text === 'string') return part.text;
      return '';
    })
    .join('')
    .trim();
}

async function completeXai(
  key: string,
  system: string,
  history: ConciergeHistoryTurn[],
  message: string,
  signal: AbortSignal,
): Promise<string | null> {
  for (const model of XAI_MODELS) {
    if (signal.aborted) return null;
    try {
      const res = await fetch('https://api.x.ai/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({
          model,
          temperature: 0.3,
          max_tokens: 420,
          messages: [
            { role: 'system', content: system },
            ...history.map((turn) => ({ role: turn.role, content: turn.text })),
            { role: 'user', content: message },
          ],
        }),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as { choices?: Array<{ message?: { content?: unknown } }> };
      const text = messageText(json.choices?.[0]?.message?.content);
      if (text) return text;
    } catch {
      return null;
    }
  }
  return null;
}

async function completeGemini(
  key: string,
  system: string,
  history: ConciergeHistoryTurn[],
  message: string,
  signal: AbortSignal,
): Promise<string | null> {
  const contents = [
    ...history.map((turn) => ({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.text }],
    })),
    { role: 'user', parts: [{ text: message }] },
  ];
  for (const model of GEMINI_MODELS) {
    if (signal.aborted) return null;
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents,
            generationConfig: { temperature: 0.3, maxOutputTokens: 420 },
          }),
        },
      );
      if (!res.ok) continue;
      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: unknown }> } }>;
      };
      const text = messageText(json.candidates?.[0]?.content?.parts?.[0]?.text);
      if (text) return text;
    } catch {
      return null;
    }
  }
  return null;
}

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const read = await readJsonBody<Record<string, unknown>>(request);
  if (!read.ok) return read.response;
  const parsed = readConciergeBody(read.body);
  if (!parsed.ok) return corsJson(request, { error: parsed.error }, 400);

  const conditions = await loadConditions();
  const local = localConciergeReply(parsed.message, parsed.context, conditions);
  let reply = sanitizeConciergeReply(local.reply);
  let source: 'ai' | 'guide' = 'guide';

  const xaiKey = env.XAI_API_KEY?.trim();
  const geminiKey = env.GEMINI_API_KEY?.trim();
  if ((xaiKey || geminiKey) && allowModel()) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), LLM_MS);
    try {
      const system = conciergeSystemPrompt(
        buildPublicKnowledgeBrief(parsed.context.house ?? 'all'),
        parsed.context,
        conditions,
      );
      const drafted = xaiKey
        ? await completeXai(xaiKey, system, parsed.history, parsed.message, controller.signal)
        : await completeGemini(geminiKey ?? '', system, parsed.history, parsed.message, controller.signal);
      const clean = drafted ? sanitizeConciergeReply(drafted) : '';
      if (clean) {
        reply = clean;
        source = 'ai';
      }
    } catch {
      source = 'guide';
    } finally {
      clearTimeout(timer);
    }
  }

  return corsJson(
    request,
    {
      ok: true,
      reply,
      suggestions: local.suggestions,
      followUps: local.followUps,
      source,
    },
    200,
    { 'Cache-Control': 'no-store' },
  );
};

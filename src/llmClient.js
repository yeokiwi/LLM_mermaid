'use strict';

// Lazily require SDK clients so the app only loads the one it needs.
// Both @anthropic-ai/sdk and openai are CommonJS-compatible.

const DEFAULT_MAX_TOKENS = 4096;
const DEFAULT_OPENAI_MODEL = 'gpt-4o';
const DEFAULT_CLAUDE_MODEL = 'claude-sonnet-4-6';

/**
 * Generate a Mermaid diagram using the specified LLM provider.
 *
 * @param {string} systemPrompt
 * @param {string} userMessage
 * @param {{ provider: string, baseURL?: string, apiKey?: string, model?: string }} options
 * @returns {Promise<string>} Raw Mermaid diagram syntax
 */
async function generateDiagram(systemPrompt, userMessage, options) {
  const { provider } = options;
  if (provider === 'claude') {
    return generateWithClaude(systemPrompt, userMessage, options);
  }
  // All other providers (openai, ollama, groq, together, etc.) use the OpenAI-compatible API.
  return generateWithOpenAICompatible(systemPrompt, userMessage, options);
}

// ---------------------------------------------------------------------------
// Claude (Anthropic) — uses @anthropic-ai/sdk
// ---------------------------------------------------------------------------

async function generateWithClaude(systemPrompt, userMessage, options) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      'ANTHROPIC_API_KEY environment variable is not set.\n' +
      'Export it with: export ANTHROPIC_API_KEY=sk-ant-...'
    );
  }

  const model = options.model || process.env.LLM_MODEL || DEFAULT_CLAUDE_MODEL;

  const Anthropic = require('@anthropic-ai/sdk');
  const client = new Anthropic.default({ apiKey });

  let response;
  try {
    response = await client.messages.create({
      model,
      max_tokens: DEFAULT_MAX_TOKENS,
      system: systemPrompt,
      messages: [{ role: 'user', content: userMessage }],
    });
  } catch (err) {
    throw translateApiError(err, 'Claude');
  }

  const text = response.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('');

  return cleanDiagramOutput(text);
}

// ---------------------------------------------------------------------------
// OpenAI-compatible — uses the openai SDK with optional custom baseURL.
// Works with: OpenAI, Ollama, LM Studio, Groq, Together AI, Mistral, etc.
// ---------------------------------------------------------------------------

async function generateWithOpenAICompatible(systemPrompt, userMessage, options) {
  const { provider, baseURL } = options;

  const apiKey = resolveApiKey(options, baseURL);
  const model = options.model || process.env.LLM_MODEL || DEFAULT_OPENAI_MODEL;

  const { OpenAI } = require('openai');
  const clientOptions = { apiKey };
  if (baseURL) clientOptions.baseURL = baseURL;

  const client = new OpenAI(clientOptions);
  const label = provider || 'OpenAI-compatible';

  let response;
  try {
    response = await client.chat.completions.create({
      model,
      max_tokens: DEFAULT_MAX_TOKENS,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
    });
  } catch (err) {
    throw translateApiError(err, label);
  }

  const text = response.choices[0]?.message?.content ?? '';
  return cleanDiagramOutput(text);
}

/**
 * Resolve the API key for an OpenAI-compatible request.
 * Order of precedence:
 *   1. --api-key CLI flag  (options.apiKey)
 *   2. LLM_API_KEY env var
 *   3. OPENAI_API_KEY env var (backward compat)
 *   4. 'local' dummy for localhost endpoints (Ollama / LM Studio ignore the key)
 */
function resolveApiKey(options, baseURL) {
  if (options.apiKey) return options.apiKey;
  if (process.env.LLM_API_KEY) return process.env.LLM_API_KEY;
  if (process.env.OPENAI_API_KEY) return process.env.OPENAI_API_KEY;

  // Local endpoints (Ollama, LM Studio) don't authenticate — supply a dummy.
  if (baseURL && isLocalEndpoint(baseURL)) return 'local';

  throw new Error(
    'No API key found for OpenAI-compatible provider.\n' +
    'Set one of: LLM_API_KEY, OPENAI_API_KEY, or use the --api-key flag.\n' +
    'For local endpoints (Ollama, LM Studio), the key is not required.'
  );
}

function isLocalEndpoint(url) {
  try {
    const { hostname } = new URL(url);
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Strip any markdown fences the LLM may have added despite instructions.
 * e.g.  ```mermaid\n...\n```  →  ...
 */
function cleanDiagramOutput(text) {
  const trimmed = text.trim();
  const fenceOpen = /^```(?:mermaid)?\s*\n?/i;
  const fenceClose = /\n?```\s*$/;
  return trimmed.replace(fenceOpen, '').replace(fenceClose, '').trim();
}

function translateApiError(err, providerName) {
  const status = err.status || err.statusCode;
  if (status === 401) {
    return new Error(`${providerName}: Invalid API key. Check your credentials.`);
  }
  if (status === 429) {
    return new Error(`${providerName}: Rate limit exceeded. Wait a moment and retry.`);
  }
  if (status === 400) {
    return new Error(`${providerName}: Bad request — the input may be too large. Try with a smaller file.`);
  }
  if (status === 413) {
    return new Error(`${providerName}: Request too large. Use --file on a single file or reduce folder size.`);
  }
  if (status >= 500) {
    return new Error(`${providerName}: Server error (${status}). Try again shortly.`);
  }
  return new Error(`${providerName} API error: ${err.message}`);
}

module.exports = { generateDiagram };

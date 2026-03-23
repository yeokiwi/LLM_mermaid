'use strict';

// Lazily require SDK clients so the app only loads the one it needs.
// Both @anthropic-ai/sdk and openai are CommonJS-compatible.

const DEFAULT_MAX_TOKENS = 4096;

/**
 * Generate a Mermaid diagram using the specified LLM provider.
 *
 * @param {string} systemPrompt
 * @param {string} userMessage
 * @param {'claude'|'openai'} provider
 * @returns {Promise<string>} Raw Mermaid diagram syntax
 */
async function generateDiagram(systemPrompt, userMessage, provider) {
  if (provider === 'claude') {
    return generateWithClaude(systemPrompt, userMessage);
  }
  if (provider === 'openai') {
    return generateWithOpenAI(systemPrompt, userMessage);
  }
  throw new Error(`Unknown provider: "${provider}". Valid options: claude, openai`);
}

// ---------------------------------------------------------------------------
// Claude (Anthropic)
// ---------------------------------------------------------------------------

async function generateWithClaude(systemPrompt, userMessage) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      'ANTHROPIC_API_KEY environment variable is not set.\n' +
      'Export it with: export ANTHROPIC_API_KEY=sk-ant-...'
    );
  }

  const Anthropic = require('@anthropic-ai/sdk');
  const client = new Anthropic.default({ apiKey });

  let response;
  try {
    response = await client.messages.create({
      model: 'claude-sonnet-4-6',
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
// OpenAI
// ---------------------------------------------------------------------------

async function generateWithOpenAI(systemPrompt, userMessage) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'OPENAI_API_KEY environment variable is not set.\n' +
      'Export it with: export OPENAI_API_KEY=sk-...'
    );
  }

  const { OpenAI } = require('openai');
  const client = new OpenAI({ apiKey });

  let response;
  try {
    response = await client.chat.completions.create({
      model: 'gpt-4o',
      max_tokens: DEFAULT_MAX_TOKENS,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
    });
  } catch (err) {
    throw translateApiError(err, 'OpenAI');
  }

  const text = response.choices[0]?.message?.content ?? '';
  return cleanDiagramOutput(text);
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

  // Remove opening ```mermaid or ``` fence
  const fenceOpen = /^```(?:mermaid)?\s*\n?/i;
  // Remove closing ``` fence
  const fenceClose = /\n?```\s*$/;

  return trimmed
    .replace(fenceOpen, '')
    .replace(fenceClose, '')
    .trim();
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

'use strict';

// Rough token estimate: ~1 token per 4 characters
const CHARS_PER_TOKEN = 4;
// Leave headroom for the response (4096 tokens) and prompt overhead
const MAX_PROMPT_TOKENS = 150_000;

const DIAGRAM_GUIDANCE = {
  flowchart: 'the main execution flow, branching logic, loops, and key decision points',
  class: 'all classes, structs, interfaces, their attributes, methods, and relationships (inheritance, composition, association)',
  sequence: 'the sequence of function calls, method invocations, or inter-component message flows',
};

const AUTO_SELECTION_HINT = `
Choose the most appropriate Mermaid diagram type for this code:
- Use "classDiagram" if the code contains classes, structs, interfaces, or object hierarchies
- Use "sequenceDiagram" if the code primarily shows interactions, API calls, async flows, or message passing
- Use "flowchart TD" if the code shows algorithms, control flow, branching logic, or procedural steps
`.trim();

/**
 * Build a system prompt + user message pair for the LLM.
 *
 * @param {object|object[]} fileData  Single file object or array of file objects
 * @param {'auto'|'flowchart'|'class'|'sequence'} diagramType
 * @returns {{ systemPrompt: string, userMessage: string }}
 */
function buildPrompt(fileData, diagramType) {
  const systemPrompt = buildSystemPrompt();
  const userMessage = Array.isArray(fileData)
    ? buildMultiFileMessage(fileData, diagramType)
    : buildSingleFileMessage(fileData, diagramType);

  warnIfLarge(userMessage);

  return { systemPrompt, userMessage };
}

function buildSystemPrompt() {
  return `You are an expert software architect and code analyst specializing in code visualization.

Your task is to analyze source code and produce a single, valid Mermaid diagram.

Rules you MUST follow:
1. Output ONLY the raw Mermaid diagram syntax — no markdown code fences, no explanation, no prose.
2. Do NOT wrap the output in \`\`\`mermaid or \`\`\` — output just the diagram starting with its type keyword.
3. The diagram must be syntactically valid and renderable by the Mermaid library.
4. Focus on the most important structural relationships and logic — omit trivial details.
5. Use descriptive, meaningful node and class names derived from the actual code.
6. If given multiple files, produce a single unified diagram showing how they relate to each other.
7. Keep the diagram reasonably sized — aim for clarity over exhaustiveness.`;
}

function buildSingleFileMessage(fileData, diagramType) {
  const { fileName, language, content } = fileData;
  const typeInstruction = buildTypeInstruction(diagramType, language);

  return `Analyze the following ${language} source code. ${typeInstruction}

File: ${fileName}
Language: ${language}

--- BEGIN CODE ---
${content}
--- END CODE ---`;
}

function buildMultiFileMessage(files, diagramType) {
  // Warn and trim if the combined content would exceed the token budget
  const trimmedFiles = trimFilesToBudget(files);
  const language = inferDominantLanguage(trimmedFiles);
  const typeInstruction = buildTypeInstruction(diagramType, language);

  const fileSections = trimmedFiles
    .map((f, i) =>
      `=== FILE ${i + 1}: ${f.fileName} (${f.language}) ===\n${f.content}`
    )
    .join('\n\n');

  return `Analyze these ${trimmedFiles.length} related source file(s) as a unified codebase. ${typeInstruction}

${fileSections}`;
}

function buildTypeInstruction(diagramType, language) {
  if (diagramType === 'auto') {
    return `${AUTO_SELECTION_HINT}`;
  }
  const guidance = DIAGRAM_GUIDANCE[diagramType];
  const mermaidKeyword = diagramType === 'class' ? 'classDiagram' : diagramType === 'sequence' ? 'sequenceDiagram' : 'flowchart TD';
  return `Generate a Mermaid "${mermaidKeyword}" diagram that captures ${guidance}.`;
}

function inferDominantLanguage(files) {
  const counts = {};
  for (const f of files) {
    counts[f.language] = (counts[f.language] || 0) + 1;
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
}

function trimFilesToBudget(files) {
  let totalChars = 0;
  const result = [];

  for (const file of files) {
    const fileChars = file.content.length;
    if (totalChars + fileChars > MAX_PROMPT_TOKENS * CHARS_PER_TOKEN) {
      console.error(
        `[llm-mermaid] Warning: Skipping "${file.fileName}" — combined input would exceed the token budget. ` +
        `Consider processing a sub-folder or using --file on individual files.`
      );
      continue;
    }
    totalChars += fileChars;
    result.push(file);
  }

  if (result.length === 0) {
    throw new Error('All files were skipped due to token budget constraints. Use --file on a single file instead.');
  }

  return result;
}

function warnIfLarge(message) {
  const estimatedTokens = Math.ceil(message.length / CHARS_PER_TOKEN);
  if (estimatedTokens > 100_000) {
    console.error(
      `[llm-mermaid] Warning: Prompt is approximately ${estimatedTokens.toLocaleString()} tokens. ` +
      `This may be slow or costly.`
    );
  }
}

module.exports = { buildPrompt };

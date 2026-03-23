#!/usr/bin/env node
'use strict';

const { Command } = require('commander');
const path = require('path');
const { readSingleFile, readFolder } = require('./src/fileReader');
const { generateDiagram } = require('./src/llmClient');
const { buildPrompt } = require('./src/promptBuilder');
const { writeOutput } = require('./src/outputHandler');
const { renderDiagram } = require('./src/renderer');

const program = new Command();

program
  .name('llm-mermaid')
  .description('Generate Mermaid diagrams from source code using an LLM')
  .version('1.0.0')
  .option('--file <path>', 'Path to a single source file')
  .option('--folder <path>', 'Path to a folder containing source files')
  .option(
    '--type <type>',
    'Diagram type: auto|flowchart|class|sequence (default: auto)',
    'auto'
  )
  .option('--output <path>', 'Output .mmd file path (defaults to stdout)')
  .option('--render', 'Render the diagram to SVG/PNG using mermaid-cli')
  .option(
    '--format <format>',
    'Render output format when --render is used: svg|png (default: svg)',
    'svg'
  )
  .option(
    '--provider <provider>',
    'LLM provider: claude|openai|<any> — use with --base-url for OpenAI-compatible endpoints (auto-detected from env if omitted)'
  )
  .option(
    '--base-url <url>',
    'Base URL for an OpenAI-compatible API (e.g. http://localhost:11434/v1 for Ollama)'
  )
  .option(
    '--model <name>',
    'Model name to use (overrides LLM_MODEL env var)'
  )
  .option(
    '--api-key <key>',
    'API key (overrides LLM_API_KEY / OPENAI_API_KEY env vars)'
  );

program.parse(process.argv);
const opts = program.opts();

async function main() {
  try {
    if (!opts.file && !opts.folder) {
      program.help();
      return;
    }
    if (opts.file && opts.folder) {
      console.error('Error: Specify either --file or --folder, not both.');
      process.exit(1);
    }

    const validTypes = ['auto', 'flowchart', 'class', 'sequence'];
    if (!validTypes.includes(opts.type)) {
      console.error(`Error: Invalid --type "${opts.type}". Valid options: ${validTypes.join(', ')}`);
      process.exit(1);
    }

    const validFormats = ['svg', 'png'];
    if (!validFormats.includes(opts.format)) {
      console.error(`Error: Invalid --format "${opts.format}". Valid options: svg, png`);
      process.exit(1);
    }

    const provider = opts.provider || detectProvider(opts.baseUrl);

    const llmOptions = {
      provider,
      baseURL: opts.baseUrl || process.env.LLM_BASE_URL,
      apiKey:  opts.apiKey,
      model:   opts.model || process.env.LLM_MODEL,
    };

    const modelLabel = llmOptions.model || (provider === 'claude' ? 'claude-sonnet-4-6' : 'gpt-4o');
    const endpointLabel = llmOptions.baseURL ? ` @ ${llmOptions.baseURL}` : '';

    let diagramText;
    let outputLabel;

    if (opts.file) {
      const fileData = readSingleFile(opts.file);
      outputLabel = path.basename(fileData.filePath, path.extname(fileData.filePath));
      console.error(`[llm-mermaid] Analyzing: ${fileData.fileName} (${fileData.language})`);
      console.error(`[llm-mermaid] Provider: ${provider} | Model: ${modelLabel}${endpointLabel} | Diagram type: ${opts.type}`);

      const { systemPrompt, userMessage } = buildPrompt(fileData, opts.type);
      diagramText = await generateDiagram(systemPrompt, userMessage, llmOptions);
    } else {
      const files = readFolder(opts.folder);
      outputLabel = path.basename(path.resolve(opts.folder));
      console.error(`[llm-mermaid] Analyzing ${files.length} file(s) in: ${opts.folder}`);
      console.error(`[llm-mermaid] Provider: ${provider} | Model: ${modelLabel}${endpointLabel} | Diagram type: ${opts.type}`);

      const { systemPrompt, userMessage } = buildPrompt(files, opts.type);
      diagramText = await generateDiagram(systemPrompt, userMessage, llmOptions);
    }

    const outputPath = writeOutput(diagramText, opts.output, outputLabel);

    if (opts.render) {
      if (!outputPath) {
        console.error('[llm-mermaid] Warning: --render requires --output to specify a file path. Skipping render.');
      } else {
        console.error(`[llm-mermaid] Rendering diagram to ${opts.format.toUpperCase()}...`);
        const renderedPath = await renderDiagram(outputPath, opts.format);
        console.error(`[llm-mermaid] Rendered: ${renderedPath}`);
      }
    }

    console.error('[llm-mermaid] Done.');
  } catch (err) {
    console.error(`[llm-mermaid] Error: ${err.message}`);
    process.exit(1);
  }
}

function detectProvider(cliBaseUrl) {
  // A custom base URL signals an OpenAI-compatible endpoint.
  if (cliBaseUrl || process.env.LLM_BASE_URL) return 'openai-compatible';
  // A generic LLM key without a base URL also implies OpenAI-compatible mode.
  if (process.env.LLM_API_KEY) return 'openai-compatible';
  if (process.env.ANTHROPIC_API_KEY) return 'claude';
  if (process.env.OPENAI_API_KEY) return 'openai';
  throw new Error(
    'No LLM API key or base URL found in environment.\n' +
    'Options:\n' +
    '  Claude:               export ANTHROPIC_API_KEY=sk-ant-...\n' +
    '  OpenAI:               export OPENAI_API_KEY=sk-...\n' +
    '  OpenAI-compatible:    export LLM_BASE_URL=http://localhost:11434/v1\n' +
    '  Or pass --provider, --api-key, and/or --base-url flags.'
  );
}

main();

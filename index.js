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
    'LLM provider: claude|openai (auto-detected from env if omitted)'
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

    const provider = opts.provider || detectProvider();

    let diagramText;
    let outputLabel;

    if (opts.file) {
      const fileData = readSingleFile(opts.file);
      outputLabel = path.basename(fileData.filePath, path.extname(fileData.filePath));
      console.error(`[llm-mermaid] Analyzing: ${fileData.fileName} (${fileData.language})`);
      console.error(`[llm-mermaid] Provider: ${provider} | Diagram type: ${opts.type}`);

      const { systemPrompt, userMessage } = buildPrompt(fileData, opts.type);
      diagramText = await generateDiagram(systemPrompt, userMessage, provider);
    } else {
      const files = readFolder(opts.folder);
      outputLabel = path.basename(path.resolve(opts.folder));
      console.error(`[llm-mermaid] Analyzing ${files.length} file(s) in: ${opts.folder}`);
      console.error(`[llm-mermaid] Provider: ${provider} | Diagram type: ${opts.type}`);

      const { systemPrompt, userMessage } = buildPrompt(files, opts.type);
      diagramText = await generateDiagram(systemPrompt, userMessage, provider);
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

function detectProvider() {
  if (process.env.ANTHROPIC_API_KEY) return 'claude';
  if (process.env.OPENAI_API_KEY) return 'openai';
  throw new Error(
    'No LLM API key found in environment.\n' +
    'Set ANTHROPIC_API_KEY for Claude or OPENAI_API_KEY for OpenAI,\n' +
    'or specify --provider <claude|openai> with the appropriate key set.'
  );
}

main();

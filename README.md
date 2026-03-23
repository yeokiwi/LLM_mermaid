# LLM Mermaid Diagram Generator

A Node.js CLI tool that uses an LLM (Claude or OpenAI) to analyze source code and generate [Mermaid](https://mermaid.js.org/) diagrams.

## Supported Languages

| Extension | Language |
|-----------|----------|
| `.js` | JavaScript |
| `.ts` | TypeScript |
| `.py` | Python |
| `.c` | C |
| `.cpp` | C++ |
| `.h` / `.hpp` | C/C++ Headers |

## Setup

```bash
# Install dependencies
npm install

# Set your API key
export ANTHROPIC_API_KEY=sk-ant-...
# or
export OPENAI_API_KEY=sk-...
```

> For rendering to SVG/PNG, `@mermaid-js/mermaid-cli` uses Puppeteer (headless Chrome).
> It is installed with `npm install` but requires a compatible Chromium installation.

## Usage

### Analyze a single file

```bash
node index.js --file src/main.cpp
```

### Analyze all files in a folder

```bash
node index.js --folder src/
```

### Specify a diagram type

```bash
node index.js --file app.py --type class
node index.js --folder lib/ --type flowchart
node index.js --file server.ts --type sequence
```

Available types: `auto` (default), `flowchart`, `class`, `sequence`

### Save output to a file

```bash
# Save as a .mmd file (Mermaid syntax)
node index.js --file main.js --output diagrams/main

# Save to a directory (auto-named)
node index.js --folder src/ --output diagrams/
```

### Render to SVG or PNG

The `--render` flag requires `--output` to specify a file path.

```bash
# Render to SVG (default)
node index.js --file app.py --output diagrams/app --render

# Render to PNG
node index.js --folder src/ --output diagrams/src --render --format png
```

### Use a specific LLM provider

```bash
# Use Claude (default when ANTHROPIC_API_KEY is set)
node index.js --file main.cpp --provider claude

# Use OpenAI GPT-4o
node index.js --file main.cpp --provider openai
```

## CLI Reference

| Flag | Default | Description |
|------|---------|-------------|
| `--file <path>` | — | Path to a single source file |
| `--folder <path>` | — | Path to a folder (recursive) |
| `--type <type>` | `auto` | Diagram type: `auto`, `flowchart`, `class`, `sequence` |
| `--output <path>` | stdout | Output `.mmd` file path or directory |
| `--render` | off | Render to SVG/PNG using mermaid-cli |
| `--format <format>` | `svg` | Render format: `svg` or `png` |
| `--provider <provider>` | auto | LLM provider: `claude` or `openai` |

## Architecture

```
index.js              — CLI entry point and orchestration
src/
  fileReader.js       — Read single files or recursively traverse folders
  promptBuilder.js    — Construct LLM prompts for diagram generation
  llmClient.js        — Multi-provider LLM wrapper (Claude + OpenAI)
  outputHandler.js    — Write .mmd output to stdout or files
  renderer.js         — Render .mmd files to SVG/PNG via mermaid-cli
```

## Output Format

The tool outputs raw Mermaid diagram syntax (`.mmd` files). These can be:

- **Rendered** directly with `--render` flag (produces `.svg` or `.png`)
- **Viewed** in VS Code with the [Mermaid Preview](https://marketplace.visualstudio.com/items?itemName=bierner.markdown-mermaid) extension
- **Embedded** in Markdown files with ` ```mermaid ` code blocks
- **Processed** with the [Mermaid CLI](https://github.com/mermaid-js/mermaid-cli) separately

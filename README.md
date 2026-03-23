# LLM Mermaid Diagram Generator

A Node.js CLI tool that uses an LLM to analyze source code and generate [Mermaid](https://mermaid.js.org/) diagrams.

Supports **any OpenAI-compatible API** — including Ollama, LM Studio, Groq, Together AI, Mistral, and more — as well as Anthropic Claude and OpenAI directly.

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
npm install
```

> For rendering to SVG/PNG (`--render`), Puppeteer needs a Chrome browser.
> Remove the `PUPPETEER_SKIP_DOWNLOAD=true` line from `.npmrc` and re-run `npm install` to download it automatically.

Set your API key or endpoint depending on the provider you want to use:

```bash
# Anthropic Claude
export ANTHROPIC_API_KEY=sk-ant-...

# OpenAI
export OPENAI_API_KEY=sk-...

# OpenAI-compatible (e.g. Ollama running locally)
export LLM_BASE_URL=http://localhost:11434/v1
export LLM_MODEL=llama3.2        # model to use
export LLM_API_KEY=              # leave empty for local providers
```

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
# Save as a .mmd file
node index.js --file main.js --output diagrams/main

# Save into a directory (auto-named)
node index.js --folder src/ --output diagrams/
```

### Render to SVG or PNG

```bash
node index.js --file app.py --output diagrams/app --render
node index.js --folder src/ --output diagrams/src --render --format png
```

---

## OpenAI-Compatible Providers

Any service that exposes an OpenAI-compatible chat completions endpoint works via `--base-url`.

### Ollama (local)

```bash
# Start Ollama first: ollama serve
node index.js --file main.py \
  --base-url http://localhost:11434/v1 \
  --model llama3.2
```

### LM Studio (local)

```bash
# Start LM Studio's local server on port 1234
node index.js --file main.py \
  --base-url http://localhost:1234/v1 \
  --model local-model
```

### Groq

```bash
node index.js --file main.py \
  --base-url https://api.groq.com/openai/v1 \
  --model llama-3.3-70b-versatile \
  --api-key $GROQ_API_KEY
```

### Together AI

```bash
node index.js --file main.py \
  --base-url https://api.together.xyz/v1 \
  --model mistralai/Mixtral-8x7B-Instruct-v0.1 \
  --api-key $TOGETHER_API_KEY
```

### Mistral AI

```bash
node index.js --file main.py \
  --base-url https://api.mistral.ai/v1 \
  --model mistral-large-latest \
  --api-key $MISTRAL_API_KEY
```

### Any other compatible endpoint

```bash
node index.js --file main.py \
  --base-url https://your-endpoint/v1 \
  --model your-model-name \
  --api-key your-key
```

---

## CLI Reference

| Flag | Default | Description |
|------|---------|-------------|
| `--file <path>` | — | Path to a single source file |
| `--folder <path>` | — | Path to a folder (recursive) |
| `--type <type>` | `auto` | Diagram type: `auto`, `flowchart`, `class`, `sequence` |
| `--output <path>` | stdout | Output `.mmd` file path or directory |
| `--render` | off | Render to SVG/PNG using mermaid-cli |
| `--format <format>` | `svg` | Render format: `svg` or `png` |
| `--provider <name>` | auto | LLM provider label: `claude`, `openai`, or any name |
| `--base-url <url>` | — | Base URL for an OpenAI-compatible API |
| `--model <name>` | — | Model name (overrides `LLM_MODEL` env var) |
| `--api-key <key>` | — | API key (overrides `LLM_API_KEY` / `OPENAI_API_KEY`) |

## Environment Variables

| Variable | Description |
|----------|-------------|
| `ANTHROPIC_API_KEY` | Anthropic Claude API key |
| `OPENAI_API_KEY` | OpenAI API key |
| `LLM_BASE_URL` | Base URL for an OpenAI-compatible endpoint |
| `LLM_MODEL` | Default model name |
| `LLM_API_KEY` | API key for an OpenAI-compatible endpoint |

CLI flags take precedence over environment variables.

## Provider Auto-Detection

If `--provider` is not specified, the app detects the provider in this order:

1. `--base-url` flag or `LLM_BASE_URL` env var set → OpenAI-compatible mode
2. `LLM_API_KEY` env var set → OpenAI-compatible mode
3. `ANTHROPIC_API_KEY` set → Claude
4. `OPENAI_API_KEY` set → OpenAI

## Architecture

```
index.js              — CLI entry point and orchestration
src/
  fileReader.js       — Read single files or recursively traverse folders
  promptBuilder.js    — Construct LLM prompts for diagram generation
  llmClient.js        — Multi-provider LLM wrapper (Claude + any OpenAI-compatible API)
  outputHandler.js    — Write .mmd output to stdout or files
  renderer.js         — Render .mmd files to SVG/PNG via mermaid-cli
```

## Output Format

The tool outputs raw Mermaid diagram syntax (`.mmd` files). These can be:

- **Rendered** directly with `--render` flag (produces `.svg` or `.png`)
- **Viewed** in VS Code with the [Mermaid Preview](https://marketplace.visualstudio.com/items?itemName=bierner.markdown-mermaid) extension
- **Embedded** in Markdown files with ` ```mermaid ` code blocks
- **Processed** with the [Mermaid CLI](https://github.com/mermaid-js/mermaid-cli) separately

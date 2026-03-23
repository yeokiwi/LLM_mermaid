'use strict';

const fs = require('fs');
const path = require('path');

/**
 * Write Mermaid diagram text to stdout or a file.
 *
 * @param {string} diagramText  Raw Mermaid syntax
 * @param {string|undefined} outputPath  CLI --output value (file path or undefined)
 * @param {string} label  Base name used to generate a filename when outputPath is not given
 * @returns {string|null}  Absolute path of the written .mmd file, or null if written to stdout
 */
function writeOutput(diagramText, outputPath, label) {
  if (!outputPath) {
    process.stdout.write(diagramText + '\n');
    return null;
  }

  const resolved = path.resolve(outputPath);

  // If the output path looks like a directory (ends with separator or already exists as dir)
  let targetFile;
  if (outputPath.endsWith(path.sep) || outputPath.endsWith('/') || isExistingDirectory(resolved)) {
    fs.mkdirSync(resolved, { recursive: true });
    const safeName = sanitizeFileName(label);
    targetFile = path.join(resolved, `${safeName}.mmd`);
  } else {
    // Treat as a file path — ensure the parent directory exists
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    // Always use .mmd extension
    targetFile = resolved.endsWith('.mmd') ? resolved : resolved + '.mmd';
  }

  fs.writeFileSync(targetFile, diagramText + '\n', 'utf8');
  console.error(`[llm-mermaid] Diagram saved: ${targetFile}`);
  return targetFile;
}

function isExistingDirectory(p) {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

function sanitizeFileName(name) {
  // Remove or replace characters that are invalid in filenames
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

module.exports = { writeOutput };

'use strict';

const path = require('path');

/**
 * Render a .mmd file to SVG or PNG using @mermaid-js/mermaid-cli.
 *
 * @mermaid-js/mermaid-cli is an ES module, so we use dynamic import()
 * which is supported inside async functions in CommonJS Node.js 18+.
 *
 * @param {string} mmdFilePath  Absolute path to the .mmd input file
 * @param {'svg'|'png'} format  Output format
 * @returns {Promise<string>}  Absolute path to the rendered output file
 */
async function renderDiagram(mmdFilePath, format) {
  const ext = format === 'png' ? '.png' : '.svg';
  const outputFile = mmdFilePath.replace(/\.mmd$/, ext);

  let run;
  try {
    // Dynamic import works from CommonJS in Node.js 18+
    ({ run } = await import('@mermaid-js/mermaid-cli'));
  } catch (err) {
    throw new Error(
      '@mermaid-js/mermaid-cli is not installed or failed to load.\n' +
      'Run: npm install\n' +
      `Original error: ${err.message}`
    );
  }

  try {
    await run(mmdFilePath, outputFile, {
      quiet: true,
      outputFormat: format,
    });
  } catch (err) {
    throw new Error(
      `Mermaid rendering failed for "${path.basename(mmdFilePath)}".\n` +
      'This is usually caused by invalid Mermaid syntax in the generated diagram.\n' +
      `Details: ${err.message}`
    );
  }

  return outputFile;
}

module.exports = { renderDiagram };

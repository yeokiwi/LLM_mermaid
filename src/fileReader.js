'use strict';

const fs = require('fs');
const path = require('path');

const SUPPORTED_EXTENSIONS = {
  '.js':  'JavaScript',
  '.ts':  'TypeScript',
  '.py':  'Python',
  '.c':   'C',
  '.cpp': 'C++',
  '.h':   'C/C++ Header',
  '.hpp': 'C++ Header',
};

// Folders to skip when traversing a directory
const SKIP_DIRS = new Set([
  'node_modules', '.git', 'dist', 'build', '__pycache__',
  '.cache', 'vendor', 'out', 'target', '.venv', 'venv',
]);

// Max file size to read before truncating (80 KB)
const MAX_FILE_SIZE = 80 * 1024;

/**
 * Read a single source file.
 * @param {string} filePath
 * @returns {{ filePath: string, fileName: string, language: string, content: string }}
 */
function readSingleFile(filePath) {
  const resolved = path.resolve(filePath);

  if (!fs.existsSync(resolved)) {
    throw new Error(`File not found: ${filePath}`);
  }

  const stat = fs.statSync(resolved);
  if (!stat.isFile()) {
    throw new Error(`Path is not a file: ${filePath}`);
  }

  const ext = path.extname(resolved).toLowerCase();
  if (!SUPPORTED_EXTENSIONS[ext]) {
    throw new Error(
      `Unsupported file type: ${ext}\n` +
      `Supported extensions: ${Object.keys(SUPPORTED_EXTENSIONS).join(', ')}`
    );
  }

  return buildFileData(resolved);
}

/**
 * Read all supported source files from a folder (recursive).
 * @param {string} folderPath
 * @returns {Array<{ filePath: string, fileName: string, language: string, content: string }>}
 */
function readFolder(folderPath) {
  const resolved = path.resolve(folderPath);

  if (!fs.existsSync(resolved)) {
    throw new Error(`Folder not found: ${folderPath}`);
  }

  const stat = fs.statSync(resolved);
  if (!stat.isDirectory()) {
    throw new Error(`Path is not a directory: ${folderPath}`);
  }

  const files = collectFiles(resolved);

  if (files.length === 0) {
    throw new Error(
      `No supported source files found in: ${folderPath}\n` +
      `Supported extensions: ${Object.keys(SUPPORTED_EXTENSIONS).join(', ')}`
    );
  }

  return files.map(buildFileData);
}

/**
 * Recursively collect all supported file paths under a directory.
 */
function collectFiles(dir) {
  const results = [];

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) {
        results.push(...collectFiles(path.join(dir, entry.name)));
      }
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (SUPPORTED_EXTENSIONS[ext]) {
        results.push(path.join(dir, entry.name));
      }
    }
  }

  return results;
}

/**
 * Build a file data object from an absolute file path.
 */
function buildFileData(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const language = SUPPORTED_EXTENSIONS[ext];
  let content = fs.readFileSync(filePath, 'utf8');

  if (Buffer.byteLength(content, 'utf8') > MAX_FILE_SIZE) {
    content = content.slice(0, MAX_FILE_SIZE) + '\n// [content truncated — file exceeds size limit]';
  }

  return {
    filePath,
    fileName: path.basename(filePath),
    language,
    content,
  };
}

module.exports = { readSingleFile, readFolder, SUPPORTED_EXTENSIONS };

const path = require("path");

// globby is ESM; in CommonJS you need to read named export
const { globby } = require("globby");

async function walkFiles(rootDir, exts) {
  const patterns = exts.map((e) => `**/*.${e}`);
  const files = await globby(patterns, { cwd: rootDir, absolute: true, gitignore: true });
  return files.map((f) => path.normalize(f));
}

module.exports = { walkFiles };

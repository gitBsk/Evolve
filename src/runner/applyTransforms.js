const fs = require('fs/promises');
const path = require('path');
const prettier = require('prettier');
const { transforms } = require('../transforms');

async function applyTransformsToFile({ file, inDir, outDir, dryRun, verbose, report }) {
  report.summary.filesProcessed++;

  const rel = path.relative(inDir, file);
  const outFile = path.join(outDir, rel);

  let input;
  try {
    input = await fs.readFile(file, 'utf8');
  } catch (err) {
    report.summary.errors++;
    report.files.push({ file: rel, changed: false, error: err.message, warnings: [] });
    console.error(`  [ERROR] Cannot read ${rel}: ${err.message}`);
    return;
  }

  let code = input;
  const fileWarnings = [];
  const transformLog = [];

  for (const t of transforms) {
    try {
      const res = t.run(code, { filePath: file });
      code = res.code;
      if (res.warnings?.length) {
        fileWarnings.push(...res.warnings);
        if (verbose) {
          res.warnings.forEach((w) => console.warn(`    [WARN][${t.name}] ${w}`));
        }
      }
      transformLog.push({ transform: t.name, warnings: res.warnings?.length || 0 });
    } catch (err) {
      const msg = `Transform ${t.name} threw: ${err.message}`;
      fileWarnings.push(msg);
      console.error(`  [ERROR] ${msg}`);
      transformLog.push({ transform: t.name, error: err.message });
      // Continue with remaining transforms even if one fails
    }
  }

  const changed = code !== input;

  if (changed) {
    report.summary.filesWritten++;
  }

  report.summary.warnings += fileWarnings.length;
  report.files.push({
    file: rel,
    changed,
    warnings: fileWarnings,
    transforms: transformLog,
  });

  if (dryRun) {
    const status = changed ? '[CHANGED]' : '[NO CHANGE]';
    console.log(`  ${status} ${rel} (${fileWarnings.length} warnings)`);
    return;
  }

  await fs.mkdir(path.dirname(outFile), { recursive: true });

  if (changed) {
    let formatted = code;
    try {
      formatted = await prettier.format(code, { parser: 'babel', singleQuote: true, semi: true });
    } catch {
      // Prettier failed — write unformatted (parse error in generated code, needs manual fix)
      fileWarnings.push(`Prettier formatting failed — output may need manual formatting`);
    }
    await fs.writeFile(outFile, formatted, 'utf8');
    console.log(`  [CONVERTED] ${rel} (${fileWarnings.length} warnings)`);
  } else {
    await fs.writeFile(outFile, input, 'utf8');
    console.log(`  [COPIED]    ${rel}`);
  }
}

module.exports = { applyTransformsToFile };

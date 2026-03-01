#!/usr/bin/env node
'use strict';

const path = require('path');
const yargs = require('yargs/yargs');
const { hideBin } = require('yargs/helpers');
const { walkFiles } = require('./runner/fileWalker');
const { applyTransformsToFile } = require('./runner/applyTransforms');
const { initReport, writeReport } = require('./runner/report');

async function main() {
  const argv = yargs(hideBin(process.argv))
    .scriptName('evolve')
    .usage('Usage: $0 --in <inputDir> --out <outputDir> [options]')
    .option('in', {
      alias: 'i',
      type: 'string',
      demandOption: true,
      describe: 'Input directory containing Selenium test files',
    })
    .option('out', {
      alias: 'o',
      type: 'string',
      demandOption: true,
      describe: 'Output directory for converted Playwright test files',
    })
    .option('ext', {
      alias: 'e',
      type: 'string',
      default: 'js,ts',
      describe: 'File extensions to process (comma-separated)',
    })
    .option('dry', {
      alias: 'd',
      type: 'boolean',
      default: false,
      describe: 'Dry run — show what would be converted without writing files',
    })
    .option('verbose', {
      alias: 'v',
      type: 'boolean',
      default: false,
      describe: 'Print per-transform warnings to stdout',
    })
    .option('no-report', {
      type: 'boolean',
      default: false,
      describe: 'Skip writing the migration report JSON',
    })
    .example('$0 --in ./selenium-tests --out ./playwright-tests', 'Convert all JS/TS files')
    .example('$0 --in ./tests --out ./pw-tests --dry', 'Preview changes without writing')
    .example('$0 --in ./tests --out ./pw-tests --ext js', 'Only convert .js files')
    .help()
    .alias('help', 'h')
    .version()
    .argv;

  const inDir = path.resolve(argv.in);
  const outDir = path.resolve(argv.out);
  const exts = argv.ext.split(',').map((s) => s.trim()).filter(Boolean);
  const dryRun = argv.dry;
  const verbose = argv.verbose;

  console.log('');
  console.log('🧬 Evolve  —  Selenium → Playwright Converter');
  console.log('='.repeat(60));
  console.log(`  Input  : ${inDir}`);
  console.log(`  Output : ${outDir}`);
  console.log(`  Exts   : ${exts.join(', ')}`);
  if (dryRun) console.log('  Mode   : DRY RUN (no files written)');
  console.log('');

  const report = initReport({ inDir, outDir, exts, dryRun });

  let files;
  try {
    files = await walkFiles(inDir, exts);
  } catch (err) {
    console.error(`[ERROR] Cannot read input directory: ${err.message}`);
    process.exit(1);
  }

  if (files.length === 0) {
    console.warn(`[WARN] No files found in ${inDir} with extensions: ${exts.join(', ')}`);
    process.exit(0);
  }

  console.log(`Found ${files.length} file(s) to process\n`);

  for (const file of files) {
    await applyTransformsToFile({ file, inDir, outDir, dryRun, verbose, report });
  }

  console.log('');
  console.log('─'.repeat(60));
  console.log(`✅ Files processed : ${report.summary.filesProcessed}`);
  console.log(`🔄 Files converted : ${report.summary.filesWritten}`);
  console.log(`📋 Files copied    : ${report.summary.filesProcessed - report.summary.filesWritten}`);
  console.log(`⚠️  Warnings        : ${report.summary.warnings}`);
  if (report.summary.errors > 0) {
    console.log(`❌ Errors          : ${report.summary.errors}`);
  }

  if (!dryRun && !argv['no-report']) {
    const { reportPath } = await writeReport(outDir, report);
    console.log('');
    console.log(`📊 HTML report  : ${reportPath}`);
  }

  console.log('');
  if (report.summary.warnings > 0) {
    console.log(
      '⚠️  Some patterns could not be automatically converted.\n' +
        '   Review the warnings in the report and perform manual fixes where indicated.'
    );
  } else {
    console.log('🎉 Conversion complete! Review the output files before running tests.');
  }
  console.log('');
}

main().catch((e) => {
  console.error('\n[FATAL]', e.message);
  if (process.env.DEBUG) console.error(e.stack);
  process.exit(1);
});

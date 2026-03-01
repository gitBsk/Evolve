const fs = require('fs/promises');
const path = require('path');

function initReport(meta) {
  return {
    meta: {
      ...meta,
      toolVersion: require('../../package.json').version,
      timestamp: new Date().toISOString(),
    },
    summary: {
      filesProcessed: 0,
      filesWritten: 0,
      filesCopied: 0,
      warnings: 0,
      errors: 0,
    },
    files: [],
  };
}

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function generateHTML(report) {
  const { meta, summary, files } = report;

  const formatDate = (iso) =>
    new Date(iso).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const successRate =
    summary.filesProcessed > 0
      ? Math.round((summary.filesWritten / summary.filesProcessed) * 100)
      : 0;

  const statusBadge = (file) => {
    if (file.error) return `<span class="badge badge-error">Error</span>`;
    if (file.changed) return `<span class="badge badge-converted">Converted</span>`;
    return `<span class="badge badge-copied">Copied</span>`;
  };

  const filesHTML = files
    .map((f) => {
      const hasWarnings = f.warnings?.length > 0;
      const hasTransforms = f.transforms?.length > 0;

      const warningsHTML = hasWarnings
        ? `<details class="expandable">
          <summary class="expandable-summary warn-summary">
            ${f.warnings.length} warning${f.warnings.length !== 1 ? 's' : ''}
          </summary>
          <ul class="warning-list">
            ${f.warnings.map((w) => `<li>${escapeHTML(w)}</li>`).join('')}
          </ul>
        </details>`
        : '';

      const transformsHTML = hasTransforms
        ? `<details class="expandable">
          <summary class="expandable-summary dim-summary">Transforms</summary>
          <div class="transform-grid">
            ${f.transforms
              .map(
                (t) => `<div class="transform-chip ${
                  t.error
                    ? 'transform-error'
                    : t.warnings > 0
                    ? 'transform-warn'
                    : 'transform-ok'
                }">
                  ${escapeHTML(t.transform)}${
                  t.error
                    ? ' <span class="chip-badge">err</span>'
                    : t.warnings > 0
                    ? ` <span class="chip-badge">${t.warnings}w</span>`
                    : ''
                }
                </div>`
              )
              .join('')}
          </div>
        </details>`
        : '';

      return `<div class="file-row ${
        f.error ? 'file-error' : f.changed ? 'file-converted' : 'file-copied'
      }">
        <div class="file-main">
          <span class="file-path">${escapeHTML(f.file)}</span>
          <div class="file-meta">
            ${statusBadge(f)}
            ${
              hasWarnings
                ? `<span class="warn-pill">⚠ ${f.warnings.length}</span>`
                : ''
            }
          </div>
        </div>
        ${warningsHTML}
        ${transformsHTML}
      </div>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Evolve — Migration Report</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text',
                   'Helvetica Neue', Arial, sans-serif;
      background: #F5F5F7;
      color: #1D1D1F;
      min-height: 100vh;
      -webkit-font-smoothing: antialiased;
    }

    /* ── Header ────────────────────────────────── */
    .header {
      background: #1D1D1F;
      padding: 52px 40px 44px;
      position: relative;
      overflow: hidden;
    }
    .header::before {
      content: '';
      position: absolute;
      top: -80px; right: -80px;
      width: 360px; height: 360px;
      background: radial-gradient(circle, rgba(124,58,237,0.22) 0%, transparent 68%);
      border-radius: 50%;
      pointer-events: none;
    }
    .header::after {
      content: '';
      position: absolute;
      bottom: -60px; left: 10%;
      width: 240px; height: 240px;
      background: radial-gradient(circle, rgba(167,139,250,0.12) 0%, transparent 70%);
      border-radius: 50%;
      pointer-events: none;
    }
    .header-inner {
      max-width: 960px;
      margin: 0 auto;
      position: relative;
      z-index: 1;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 24px;
    }
    .brand-pill {
      background: linear-gradient(135deg, #7C3AED, #A78BFA);
      color: #fff;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      padding: 5px 14px;
      border-radius: 20px;
    }
    .header-title {
      font-size: 44px;
      font-weight: 700;
      color: #FFFFFF;
      letter-spacing: -0.04em;
      line-height: 1.05;
      margin-bottom: 10px;
    }
    .header-sub {
      font-size: 15px;
      color: #86868B;
      letter-spacing: -0.01em;
    }
    .header-sub strong { color: #A78BFA; font-weight: 500; }

    /* ── Layout ─────────────────────────────────── */
    .content {
      max-width: 960px;
      margin: 0 auto;
      padding: 40px 40px 80px;
    }

    /* ── Meta bar ───────────────────────────────── */
    .meta-bar {
      background: #FFFFFF;
      border-radius: 18px;
      padding: 22px 28px;
      margin-bottom: 28px;
      display: grid;
      grid-template-columns: 1fr 1fr 1fr 1fr;
      gap: 20px;
      box-shadow: 0 1px 4px rgba(0,0,0,0.06);
    }
    .meta-item { display: flex; flex-direction: column; gap: 4px; }
    .meta-label {
      font-size: 10px;
      font-weight: 700;
      color: #98989D;
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }
    .meta-value {
      font-size: 12px;
      color: #1D1D1F;
      font-family: 'SF Mono', 'Fira Code', 'Cascadia Code', monospace;
      word-break: break-all;
    }

    /* ── Stats grid ─────────────────────────────── */
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 12px;
      margin-bottom: 16px;
    }
    .stat-card {
      background: #FFFFFF;
      border-radius: 18px;
      padding: 22px 16px 20px;
      text-align: center;
      box-shadow: 0 1px 4px rgba(0,0,0,0.06);
      transition: transform 0.15s ease, box-shadow 0.15s ease;
    }
    .stat-card:hover {
      transform: translateY(-3px);
      box-shadow: 0 6px 20px rgba(0,0,0,0.09);
    }
    .stat-number {
      font-size: 38px;
      font-weight: 700;
      letter-spacing: -0.05em;
      line-height: 1;
      margin-bottom: 6px;
    }
    .stat-label {
      font-size: 10px;
      font-weight: 600;
      color: #98989D;
      text-transform: uppercase;
      letter-spacing: 0.07em;
    }
    .c-purple { color: #7C3AED; }
    .c-green  { color: #30D158; }
    .c-blue   { color: #0A84FF; }
    .c-orange { color: #FF9F0A; }
    .c-red    { color: #FF453A; }

    /* ── Progress ───────────────────────────────── */
    .progress-card {
      background: #FFFFFF;
      border-radius: 18px;
      padding: 22px 28px;
      margin-bottom: 36px;
      box-shadow: 0 1px 4px rgba(0,0,0,0.06);
    }
    .progress-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 12px;
    }
    .progress-title {
      font-size: 13px;
      font-weight: 600;
      color: #1D1D1F;
    }
    .progress-pct {
      font-size: 26px;
      font-weight: 700;
      color: #7C3AED;
      letter-spacing: -0.04em;
    }
    .progress-track {
      height: 5px;
      background: #EDE9FE;
      border-radius: 3px;
      overflow: hidden;
    }
    .progress-fill {
      height: 100%;
      background: linear-gradient(90deg, #7C3AED, #A78BFA);
      border-radius: 3px;
    }

    /* ── Section title ──────────────────────────── */
    .section-title {
      font-size: 20px;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: #1D1D1F;
      margin-bottom: 14px;
    }

    /* ── File rows ──────────────────────────────── */
    .file-list { display: flex; flex-direction: column; gap: 8px; }
    .file-row {
      background: #FFFFFF;
      border-radius: 12px;
      padding: 14px 18px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.05);
      border-left: 3px solid transparent;
    }
    .file-converted { border-left-color: #30D158; }
    .file-copied    { border-left-color: #D2D2D7; }
    .file-error     { border-left-color: #FF453A; }
    .file-main {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .file-path {
      font-size: 12px;
      font-family: 'SF Mono', 'Fira Code', 'Cascadia Code', monospace;
      color: #1D1D1F;
      word-break: break-all;
    }
    .file-meta { display: flex; align-items: center; gap: 7px; flex-shrink: 0; }

    /* ── Badges ─────────────────────────────────── */
    .badge {
      display: inline-flex;
      align-items: center;
      padding: 3px 10px;
      border-radius: 20px;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.03em;
      text-transform: uppercase;
    }
    .badge-converted { background: #E8F9EE; color: #1A7A37; }
    .badge-copied    { background: #F2F2F7; color: #636366; }
    .badge-error     { background: #FFF0EF; color: #C0392B; }

    .warn-pill {
      font-size: 10px;
      font-weight: 700;
      color: #92400E;
      background: #FEF3C7;
      padding: 3px 9px;
      border-radius: 20px;
    }

    /* ── Expandable ─────────────────────────────── */
    .expandable { margin-top: 10px; }
    .expandable-summary {
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      list-style: none;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      user-select: none;
      padding: 2px 0;
    }
    .expandable-summary::-webkit-details-marker { display: none; }
    .expandable-summary::before {
      content: '›';
      font-size: 13px;
      transition: transform 0.15s ease;
      display: inline-block;
      line-height: 1;
    }
    details[open] > .expandable-summary::before { transform: rotate(90deg); }
    .warn-summary  { color: #B45309; }
    .warn-summary::before { color: #F59E0B; }
    .dim-summary   { color: #98989D; }
    .dim-summary::before { color: #C7C7CC; }

    .warning-list {
      margin-top: 8px;
      padding: 12px 16px;
      background: #FFFBEB;
      border-radius: 10px;
      border: 1px solid #FDE68A;
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .warning-list li {
      font-size: 11px;
      color: #78350F;
      line-height: 1.55;
      font-family: 'SF Mono', 'Fira Code', 'Cascadia Code', monospace;
      word-break: break-word;
    }

    .transform-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
      margin-top: 8px;
    }
    .transform-chip {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      padding: 3px 9px;
      border-radius: 6px;
      font-size: 10px;
      font-weight: 500;
      font-family: 'SF Mono', 'Fira Code', monospace;
    }
    .transform-ok    { background: #F2F2F7; color: #636366; }
    .transform-warn  { background: #FEF3C7; color: #92400E; }
    .transform-error { background: #FFF0EF; color: #C0392B; }
    .chip-badge { font-weight: 700; opacity: 0.85; }

    /* ── Empty state ─────────────────────────────── */
    .empty {
      text-align: center;
      padding: 56px 0;
      color: #98989D;
      font-size: 15px;
    }

    /* ── Footer ─────────────────────────────────── */
    .footer {
      text-align: center;
      padding: 40px 0 0;
      font-size: 12px;
      color: #C7C7CC;
    }
    .footer strong { color: #8B5CF6; font-weight: 600; }

    /* ── Responsive ─────────────────────────────── */
    @media (max-width: 700px) {
      .header { padding: 36px 20px 32px; }
      .header-title { font-size: 32px; }
      .content { padding: 24px 16px 60px; }
      .stats-grid { grid-template-columns: repeat(3, 1fr); }
      .meta-bar { grid-template-columns: 1fr 1fr; }
    }
    @media (max-width: 440px) {
      .stats-grid { grid-template-columns: repeat(2, 1fr); }
      .meta-bar { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>

<header class="header">
  <div class="header-inner">
    <div class="brand">
      <span class="brand-pill">🧬 Evolve</span>
    </div>
    <h1 class="header-title">Migration Report</h1>
    <p class="header-sub">
      Selenium → Playwright &nbsp;·&nbsp;
      <strong>${escapeHTML(formatDate(meta.timestamp))}</strong> &nbsp;·&nbsp;
      v${escapeHTML(meta.toolVersion)}
    </p>
  </div>
</header>

<main class="content">

  <!-- Meta bar -->
  <div class="meta-bar">
    <div class="meta-item">
      <span class="meta-label">Input directory</span>
      <span class="meta-value">${escapeHTML(meta.inDir)}</span>
    </div>
    <div class="meta-item">
      <span class="meta-label">Output directory</span>
      <span class="meta-value">${escapeHTML(meta.outDir)}</span>
    </div>
    <div class="meta-item">
      <span class="meta-label">Extensions</span>
      <span class="meta-value">${escapeHTML(meta.exts.join(', '))}</span>
    </div>
    <div class="meta-item">
      <span class="meta-label">Run mode</span>
      <span class="meta-value">${meta.dryRun ? 'Dry run' : 'Live'}</span>
    </div>
  </div>

  <!-- Stats -->
  <div class="stats-grid">
    <div class="stat-card">
      <div class="stat-number c-purple">${summary.filesProcessed}</div>
      <div class="stat-label">Processed</div>
    </div>
    <div class="stat-card">
      <div class="stat-number c-green">${summary.filesWritten}</div>
      <div class="stat-label">Converted</div>
    </div>
    <div class="stat-card">
      <div class="stat-number c-blue">${summary.filesCopied}</div>
      <div class="stat-label">Copied</div>
    </div>
    <div class="stat-card">
      <div class="stat-number c-orange">${summary.warnings}</div>
      <div class="stat-label">Warnings</div>
    </div>
    <div class="stat-card">
      <div class="stat-number c-red">${summary.errors}</div>
      <div class="stat-label">Errors</div>
    </div>
  </div>

  <!-- Conversion coverage -->
  <div class="progress-card">
    <div class="progress-row">
      <span class="progress-title">Conversion coverage</span>
      <span class="progress-pct">${successRate}%</span>
    </div>
    <div class="progress-track">
      <div class="progress-fill" style="width:${successRate}%"></div>
    </div>
  </div>

  <!-- File list -->
  <h2 class="section-title">Files</h2>
  <div class="file-list">
    ${files.length === 0 ? '<div class="empty">No files were processed.</div>' : filesHTML}
  </div>

  <div class="footer">
    Generated by <strong>Evolve</strong> v${escapeHTML(meta.toolVersion)} &nbsp;·&nbsp; Selenium → Playwright Converter
  </div>

</main>
</body>
</html>`;
}

async function writeReport(outDir, report) {
  report.summary.filesCopied =
    report.summary.filesProcessed - report.summary.filesWritten - report.summary.errors;

  await fs.mkdir(outDir, { recursive: true });

  const reportPath = path.join(outDir, 'evolve-report.html');
  await fs.writeFile(reportPath, generateHTML(report), 'utf8');

  return { reportPath };
}

module.exports = { initReport, writeReport };

import { AnalysisResult } from '../types';

const KB = 1024;
const MB = 1024 * KB;

function formatSize(bytes: number): string {
  if (bytes >= MB) return `${(bytes / MB).toFixed(2)} MB`;
  if (bytes >= KB) return `${(bytes / KB).toFixed(1)} KB`;
  return `${bytes} B`;
}

function impactBadge(impact: string): string {
  const colors: Record<string, string> = {
    high: '#ef4444',
    medium: '#f97316',
    low: '#22c55e',
  };
  return `<span style="background:${colors[impact] ?? '#666'};color:#fff;padding:2px 8px;border-radius:9999px;font-size:12px;text-transform:uppercase">${impact}</span>`;
}

export function generateHtmlReport(result: AnalysisResult): string {
  const topDeps = result.dependencies
    .filter(d => !d.isDevDependency)
    .slice(0, 10);

  const depRows = topDeps
    .map(
      d => `<tr>
        <td>${d.name}</td>
        <td>${d.version}</td>
        <td>${d.category}</td>
        <td>${formatSize(d.estimatedSize)}</td>
        <td>${formatSize(d.estimatedGzippedSize)}</td>
      </tr>`,
    )
    .join('');

  const chunkRows = result.bundleStats.chunks
    .slice(0, 20)
    .map(
      c => `<tr>
        <td>${c.name}</td>
        <td>${c.type}</td>
        <td>${formatSize(c.size)}</td>
        <td>${formatSize(c.gzippedSize)}</td>
      </tr>`,
    )
    .join('');

  const suggestionCards = result.suggestions
    .map(
      s => `<div class="suggestion ${s.impact}">
        <div class="suggestion-header">
          <h3>${s.title}</h3>
          ${impactBadge(s.impact)}
          ${s.estimatedSavings > 0 ? `<span class="savings">~${formatSize(s.estimatedSavings)} savings</span>` : ''}
        </div>
        <p>${s.description}</p>
        ${s.codeExample ? `<pre><code>${s.codeExample.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</code></pre>` : ''}
      </div>`,
    )
    .join('');

  const scoreColor =
    result.healthScore >= 80 ? '#22c55e' : result.healthScore >= 60 ? '#f97316' : '#ef4444';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Bundle Analysis Report – ${result.projectName}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #0f172a; color: #e2e8f0; padding: 24px; line-height: 1.6; }
    h1 { font-size: 28px; margin-bottom: 4px; color: #f1f5f9; }
    h2 { font-size: 20px; margin: 32px 0 16px; color: #f1f5f9; border-bottom: 1px solid #334155; padding-bottom: 8px; }
    h3 { font-size: 16px; color: #f1f5f9; }
    .meta { color: #94a3b8; margin-bottom: 32px; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; margin-bottom: 32px; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 20px; text-align: center; }
    .card-value { font-size: 28px; font-weight: 700; color: #6366f1; }
    .card-label { font-size: 13px; color: #94a3b8; margin-top: 4px; }
    .score-value { font-size: 48px; font-weight: 800; color: ${scoreColor}; }
    table { width: 100%; border-collapse: collapse; background: #1e293b; border-radius: 8px; overflow: hidden; }
    th { background: #0f172a; padding: 10px 14px; text-align: left; font-size: 13px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em; }
    td { padding: 10px 14px; border-top: 1px solid #334155; font-size: 14px; }
    .suggestion { background: #1e293b; border: 1px solid #334155; border-radius: 10px; padding: 20px; margin-bottom: 16px; }
    .suggestion.high { border-left: 4px solid #ef4444; }
    .suggestion.medium { border-left: 4px solid #f97316; }
    .suggestion.low { border-left: 4px solid #22c55e; }
    .suggestion-header { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; flex-wrap: wrap; }
    .savings { color: #22c55e; font-size: 13px; font-weight: 600; }
    pre { background: #0f172a; border-radius: 6px; padding: 14px; margin-top: 12px; overflow-x: auto; }
    code { font-family: 'Fira Code', monospace; font-size: 13px; color: #7dd3fc; }
    .breakdown { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
    .breakdown-item { background: #1e293b; border-radius: 8px; padding: 14px; text-align: center; }
    .breakdown-item .val { font-size: 24px; font-weight: 700; color: #818cf8; }
    .breakdown-item .lbl { font-size: 12px; color: #94a3b8; margin-top: 2px; }
    footer { margin-top: 48px; color: #475569; font-size: 13px; text-align: center; }
  </style>
</head>
<body>
  <h1>⚡ React Bundle Auditor</h1>
  <p class="meta">Project: <strong>${result.projectName}</strong> &nbsp;|&nbsp; Type: <strong>${result.projectType.toUpperCase()}</strong> &nbsp;|&nbsp; Analyzed: ${new Date(result.analyzedAt).toLocaleString()}</p>

  <h2>Bundle Health Score</h2>
  <div class="cards">
    <div class="card"><div class="score-value">${result.healthScore}</div><div class="card-label">Health Score / 100</div></div>
    <div class="card"><div class="card-value">${formatSize(result.bundleStats.totalSize)}</div><div class="card-label">Total Bundle Size</div></div>
    <div class="card"><div class="card-value">${formatSize(result.bundleStats.jsSize)}</div><div class="card-label">JavaScript</div></div>
    <div class="card"><div class="card-value">${formatSize(result.bundleStats.cssSize)}</div><div class="card-label">CSS</div></div>
    <div class="card"><div class="card-value">${result.bundleStats.chunks.length}</div><div class="card-label">Chunks</div></div>
    <div class="card"><div class="card-value">${result.suggestions.length}</div><div class="card-label">Suggestions</div></div>
  </div>

  <h2>Score Breakdown</h2>
  <div class="breakdown">
    <div class="breakdown-item"><div class="val">${result.healthBreakdown.bundleSize}<span style="font-size:14px">/25</span></div><div class="lbl">Bundle Size</div></div>
    <div class="breakdown-item"><div class="val">${result.healthBreakdown.duplicates}<span style="font-size:14px">/25</span></div><div class="lbl">No Duplicates</div></div>
    <div class="breakdown-item"><div class="val">${result.healthBreakdown.treeShaking}<span style="font-size:14px">/25</span></div><div class="lbl">Tree Shaking</div></div>
    <div class="breakdown-item"><div class="val">${result.healthBreakdown.codeSplitting}<span style="font-size:14px">/25</span></div><div class="lbl">Code Splitting</div></div>
  </div>

  ${result.bundleStats.chunks.length > 0 ? `
  <h2>Bundle Chunks</h2>
  <table>
    <thead><tr><th>File</th><th>Type</th><th>Size</th><th>Gzipped</th></tr></thead>
    <tbody>${chunkRows}</tbody>
  </table>` : ''}

  <h2>Top Dependencies</h2>
  <table>
    <thead><tr><th>Package</th><th>Version</th><th>Category</th><th>Est. Size</th><th>Est. Gzipped</th></tr></thead>
    <tbody>${depRows}</tbody>
  </table>

  <h2>AI Optimization Suggestions (${result.suggestions.length})</h2>
  ${suggestionCards}

  <footer>Generated by React Bundle Auditor &nbsp;•&nbsp; ${new Date().toISOString()}</footer>
</body>
</html>`;
}

export function generateJsonReport(result: AnalysisResult): string {
  return JSON.stringify(result, null, 2);
}

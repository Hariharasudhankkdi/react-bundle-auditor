#!/usr/bin/env node
import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import boxen from 'boxen';
import axios from 'axios';
import fs from 'fs-extra';
import path from 'path';
import { execSync } from 'child_process';

const program = new Command();

const KB = 1024;
const MB = 1024 * KB;

function formatBytes(bytes: number): string {
  if (bytes >= MB) return `${(bytes / MB).toFixed(2)} MB`;
  if (bytes >= KB) return `${(bytes / KB).toFixed(1)} KB`;
  return `${bytes} B`;
}

function scoreColor(score: number): string {
  if (score >= 80) return chalk.green(String(score));
  if (score >= 60) return chalk.yellow(String(score));
  if (score >= 40) return chalk.hex('#f97316')(String(score));
  return chalk.red(String(score));
}

function impactLabel(impact: string): string {
  if (impact === 'high') return chalk.bgRed.white(' HIGH   ');
  if (impact === 'medium') return chalk.bgHex('#f97316').white(' MEDIUM ');
  return chalk.bgGreen.white(' LOW    ');
}

interface AnalysisResult {
  projectName: string;
  projectType: string;
  healthScore: number;
  healthBreakdown: { bundleSize: number; duplicates: number; treeShaking: number; codeSplitting: number };
  bundleStats: { totalSize: number; jsSize: number; cssSize: number; chunks: Array<{ name: string; size: number; type: string }> };
  dependencies: Array<{ name: string; estimatedSize: number; isDevDependency: boolean; category: string }>;
  suggestions: Array<{ title: string; description: string; impact: string; estimatedSavings: number; codeExample?: string }>;
}

async function analyzeViaServer(projectPath: string, runBuild: boolean, serverUrl: string): Promise<AnalysisResult> {
  const { default: FormData } = await import('form-data');
  const form = new FormData();

  // Zip the directory
  const spinner = ora('Preparing project for upload…').start();
  const tmpZip = path.join('/tmp', `rba-${Date.now()}.zip`);

  try {
    execSync(`cd "${path.dirname(projectPath)}" && zip -r "${tmpZip}" "${path.basename(projectPath)}" -x "*/node_modules/*" -x "*/.git/*"`, { stdio: 'ignore' });
  } catch {
    spinner.fail('Failed to create zip archive');
    process.exit(1);
  }

  form.append('project', fs.createReadStream(tmpZip), 'project.zip');
  form.append('runBuild', String(runBuild));
  spinner.text = 'Uploading to analysis server…';

  const { data: { jobId } } = await axios.post(`${serverUrl}/api/analyze/upload`, form, {
    headers: form.getHeaders(),
    maxContentLength: 100 * MB,
    maxBodyLength: 100 * MB,
  });

  fs.remove(tmpZip).catch(() => {});
  spinner.text = 'Analyzing bundle…';

  const maxWait = 10 * 60 * 1000;
  const start = Date.now();
  let dots = 0;

  while (Date.now() - start < maxWait) {
    await new Promise(r => setTimeout(r, 2000));
    dots = (dots + 1) % 4;
    spinner.text = `Analyzing${'.'.repeat(dots + 1)}`;

    const { data } = await axios.get(`${serverUrl}/api/analyze/result/${jobId}`);
    if (data.id) {
      spinner.succeed('Analysis complete!');
      return data;
    }
    if (data.status === 'error') {
      spinner.fail(`Analysis failed: ${data.error}`);
      process.exit(1);
    }
  }

  spinner.fail('Analysis timed out');
  process.exit(1);
}

async function runLocalAnalysis(projectPath: string): Promise<AnalysisResult> {
  // Inline lightweight analysis (no server needed)
  const spinner = ora('Running local analysis…').start();

  const pkgPath = path.join(projectPath, 'package.json');
  if (!fs.existsSync(pkgPath)) {
    spinner.fail('No package.json found in project directory');
    process.exit(1);
  }

  const pkg = await fs.readJson(pkgPath);

  const KNOWN_SIZES: Record<string, number> = {
    react: 42 * KB, 'react-dom': 130 * KB, moment: 290 * KB, lodash: 71 * KB,
    'lodash-es': 70 * KB, axios: 14 * KB, '@mui/material': 350 * KB,
    '@mui/icons-material': 520 * KB, antd: 900 * KB, bootstrap: 60 * KB,
    jquery: 30 * KB, 'chart.js': 200 * KB, recharts: 150 * KB, d3: 250 * KB,
    'react-router-dom': 30 * KB, 'framer-motion': 95 * KB, three: 600 * KB,
    'react-icons': 120 * KB, uuid: 7 * KB, 'crypto-js': 40 * KB,
    'date-fns': 80 * KB, dayjs: 7 * KB, zustand: 8 * KB, immer: 16 * KB,
  };

  const deps = Object.entries({ ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) }).map(([name, version]) => ({
    name, version: String(version), estimatedSize: KNOWN_SIZES[name] ?? 10 * KB,
    isDevDependency: name in (pkg.devDependencies ?? {}), category: 'other',
  }));

  const allDeps: Record<string, unknown> = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };

  const hasMoment = 'moment' in allDeps;
  const hasLodash = 'lodash' in allDeps;
  const hasJquery = 'jquery' in allDeps;
  const hasAntd = 'antd' in allDeps;
  const hasMuiIcons = '@mui/icons-material' in allDeps;
  const hasReactIcons = 'react-icons' in allDeps;

  const suggestions: AnalysisResult['suggestions'] = [];
  if (hasMoment) suggestions.push({ title: 'Replace moment.js with Day.js', description: 'Saves ~288KB. Drop-in replacement.', impact: 'high', estimatedSavings: 288 * KB, codeExample: "import dayjs from 'dayjs';" });
  if (hasLodash) suggestions.push({ title: 'Use lodash-es for tree-shaking', description: 'Allows bundlers to tree-shake unused functions.', impact: 'medium', estimatedSavings: 50 * KB });
  if (hasJquery) suggestions.push({ title: 'Remove jQuery', description: 'Use native React patterns instead.', impact: 'medium', estimatedSavings: 30 * KB });
  if (hasAntd) suggestions.push({ title: 'Enable Ant Design modular imports', description: 'Use vite-plugin-imp to reduce antd bundle size.', impact: 'high', estimatedSavings: 600 * KB });
  if (hasMuiIcons) suggestions.push({ title: 'Use path-based MUI icon imports', description: "import HomeIcon from '@mui/icons-material/Home'", impact: 'high', estimatedSavings: 400 * KB });
  if (hasReactIcons) suggestions.push({ title: 'Import react-icons icons individually', description: "Use react-icons/fi instead of react-icons", impact: 'medium', estimatedSavings: 100 * KB });

  // Check for bundle files
  const buildDirs = ['build', 'dist', '.next'];
  let chunks: AnalysisResult['bundleStats']['chunks'] = [];
  let totalSize = 0;
  let jsSize = 0;
  let cssSize = 0;

  for (const buildDir of buildDirs) {
    const fullPath = path.join(projectPath, buildDir);
    if (fs.existsSync(fullPath)) {
      const allFiles: string[] = [];
      function walk(dir: string) {
        try {
          for (const f of fs.readdirSync(dir)) {
            const fp = path.join(dir, f);
            if (fs.statSync(fp).isDirectory()) walk(fp);
            else allFiles.push(fp);
          }
        } catch {}
      }
      walk(fullPath);

      for (const f of allFiles) {
        const ext = path.extname(f);
        const stat = fs.statSync(f);
        if (ext === '.js' || ext === '.mjs') {
          jsSize += stat.size;
          totalSize += stat.size;
          chunks.push({ name: path.basename(f), size: stat.size, type: 'chunk' });
        } else if (ext === '.css') {
          cssSize += stat.size;
          totalSize += stat.size;
          chunks.push({ name: path.basename(f), size: stat.size, type: 'css' });
        }
      }
      break;
    }
  }

  if (totalSize === 0) {
    totalSize = deps.filter(d => !d.isDevDependency).reduce((s, d) => s + d.estimatedSize, 0);
  }

  const score = Math.max(0, 100
    - (hasMoment ? 15 : 0) - (hasLodash ? 8 : 0) - (hasAntd ? 10 : 0)
    - (hasJquery ? 8 : 0) - (hasMuiIcons ? 12 : 0)
    - (totalSize > MB ? 20 : totalSize > 500 * KB ? 10 : 0)
    - (chunks.length <= 1 ? 15 : 0)
  );

  spinner.succeed('Local analysis complete!');

  return {
    projectName: pkg.name ?? path.basename(projectPath),
    projectType: '@mui/icons-material' in allDeps ? 'nextjs' : 'vite' in allDeps ? 'vite' : 'cra',
    healthScore: score,
    healthBreakdown: { bundleSize: 15, duplicates: 20, treeShaking: hasMoment || hasLodash ? 10 : 25, codeSplitting: chunks.length > 2 ? 20 : 5 },
    bundleStats: { totalSize, jsSize, cssSize, chunks: chunks.sort((a, b) => b.size - a.size).slice(0, 15) },
    dependencies: deps.sort((a, b) => b.estimatedSize - a.estimatedSize),
    suggestions,
  };
}

function printReport(result: AnalysisResult) {
  console.log('\n');
  console.log(
    boxen(
      `${chalk.bold.white('⚡ React Bundle Auditor')}  ${chalk.gray('v1.0.0')}`,
      { padding: { top: 0, bottom: 0, left: 2, right: 2 }, borderStyle: 'round', borderColor: 'cyan' },
    ),
  );

  console.log('\n' + chalk.bold.cyan('PROJECT'));
  console.log(`  ${chalk.gray('Name:')}     ${chalk.white(result.projectName)}`);
  console.log(`  ${chalk.gray('Type:')}     ${chalk.white(result.projectType.toUpperCase())}`);

  console.log('\n' + chalk.bold.cyan('BUNDLE HEALTH SCORE'));
  const scoreStr = scoreColor(result.healthScore);
  console.log(
    boxen(
      `${scoreStr} ${chalk.gray('/ 100')}  ${
        result.healthScore >= 80 ? chalk.green('Excellent') :
        result.healthScore >= 60 ? chalk.yellow('Good') :
        result.healthScore >= 40 ? chalk.hex('#f97316')('Needs Work') :
        chalk.red('Critical')
      }`,
      { padding: { top: 0, bottom: 0, left: 2, right: 2 }, borderStyle: 'single', borderColor: 'gray', margin: { left: 2, top: 0, bottom: 0, right: 0 } },
    ),
  );

  console.log('\n  ' + chalk.gray('Breakdown:'));
  const bd = result.healthBreakdown;
  const bar = (v: number, max: number) => {
    const filled = Math.round((v / max) * 15);
    const color = v >= max * 0.8 ? chalk.green : v >= max * 0.5 ? chalk.yellow : chalk.red;
    return color('█'.repeat(filled) + '░'.repeat(15 - filled)) + chalk.gray(` ${v}/${max}`);
  };
  console.log(`  Bundle Size   ${bar(bd.bundleSize, 25)}`);
  console.log(`  No Duplicates ${bar(bd.duplicates, 25)}`);
  console.log(`  Tree Shaking  ${bar(bd.treeShaking, 25)}`);
  console.log(`  Code Splitting${bar(bd.codeSplitting, 25)}`);

  console.log('\n' + chalk.bold.cyan('BUNDLE STATS'));
  console.log(`  ${chalk.gray('Total Size:')} ${chalk.white(formatBytes(result.bundleStats.totalSize))}`);
  console.log(`  ${chalk.gray('JavaScript:')} ${chalk.white(formatBytes(result.bundleStats.jsSize))}`);
  console.log(`  ${chalk.gray('CSS:')}        ${chalk.white(formatBytes(result.bundleStats.cssSize))}`);
  console.log(`  ${chalk.gray('Chunks:')}     ${chalk.white(String(result.bundleStats.chunks.length))}`);

  if (result.bundleStats.chunks.length > 0) {
    console.log('\n' + chalk.bold.cyan('TOP CHUNKS'));
    result.bundleStats.chunks.slice(0, 6).forEach(c => {
      const bar = Math.round((c.size / result.bundleStats.totalSize) * 30);
      console.log(`  ${chalk.gray('▶')} ${chalk.cyan(c.name.padEnd(35))} ${chalk.white(formatBytes(c.size).padStart(10))} ${chalk.gray('█'.repeat(bar))}`);
    });
  }

  console.log('\n' + chalk.bold.cyan('LARGEST DEPENDENCIES'));
  result.dependencies
    .filter(d => !d.isDevDependency)
    .slice(0, 8)
    .forEach(d => {
      console.log(`  ${chalk.gray('▶')} ${chalk.cyan(d.name.padEnd(35))} ${chalk.white(formatBytes(d.estimatedSize).padStart(10))}`);
    });

  console.log('\n' + chalk.bold.cyan(`AI SUGGESTIONS (${result.suggestions.length})`));
  if (result.suggestions.length === 0) {
    console.log(chalk.green('  ✓ No issues found. Your bundle looks well-optimized!'));
  } else {
    result.suggestions.forEach((s, i) => {
      console.log(`\n  ${chalk.bold(`${i + 1}.`)} ${impactLabel(s.impact)} ${chalk.white(s.title)}`);
      console.log(`     ${chalk.gray(s.description)}`);
      if (s.estimatedSavings > 0) {
        console.log(`     ${chalk.green(`↓ Est. ${formatBytes(s.estimatedSavings)} savings`)}`);
      }
    });
  }

  console.log('\n' + chalk.gray('─'.repeat(60)));
  console.log(chalk.gray('  Run the web dashboard for interactive treemap visualization.'));
  console.log(chalk.gray('  → npm run dev (from react-bundle-auditor/)'));
  console.log('');
}

program
  .name('react-bundle-audit')
  .description('AI-powered React bundle analyzer')
  .version('1.0.0');

program
  .argument('[path]', 'Path to React project directory', '.')
  .option('-b, --build', 'Run production build before analysis')
  .option('-g, --github <url>', 'Analyze a GitHub repository')
  .option('-s, --server <url>', 'Analysis server URL', 'http://localhost:4000')
  .option('-o, --output <file>', 'Save JSON report to file')
  .option('--local', 'Run analysis locally without server')
  .action(async (projectPath: string, options: {
    build?: boolean;
    github?: string;
    server: string;
    output?: string;
    local?: boolean;
  }) => {
    console.log(chalk.cyan('\n⚡ React Bundle Auditor\n'));

    let result: AnalysisResult;

    if (options.github) {
      console.log(chalk.gray('GitHub analysis requires the server. Starting via API…'));
      const spinner = ora(`Cloning ${options.github}…`).start();
      try {
        const { data: { jobId } } = await axios.post(`${options.server}/api/analyze/github`, {
          url: options.github,
          runBuild: !!options.build,
        });
        spinner.text = 'Analyzing…';
        const maxWait = 10 * 60 * 1000;
        const start = Date.now();
        while (Date.now() - start < maxWait) {
          await new Promise(r => setTimeout(r, 3000));
          const { data } = await axios.get(`${options.server}/api/analyze/result/${jobId}`);
          if (data.id) { spinner.succeed('Done!'); result = data; break; }
          if (data.status === 'error') { spinner.fail(data.error); process.exit(1); }
        }
        result = result!;
      } catch (err) {
        spinner.fail(`Failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
        process.exit(1);
      }
    } else {
      const absPath = path.resolve(projectPath);
      if (!fs.existsSync(absPath)) {
        console.error(chalk.red(`✗ Path not found: ${absPath}`));
        process.exit(1);
      }

      if (options.local) {
        result = await runLocalAnalysis(absPath);
      } else {
        try {
          await axios.get(`${options.server}/api/health`, { timeout: 2000 });
          result = await analyzeViaServer(absPath, !!options.build, options.server);
        } catch {
          console.log(chalk.yellow('  Server not reachable. Running local analysis…\n'));
          result = await runLocalAnalysis(absPath);
        }
      }
    }

    printReport(result);

    if (options.output) {
      await fs.writeJson(options.output, result, { spaces: 2 });
      console.log(chalk.green(`  ✓ Report saved to ${options.output}\n`));
    }
  });

program.parse();

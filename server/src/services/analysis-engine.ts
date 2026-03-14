import path from 'path';
import fs from 'fs-extra';
import { execSync, spawn } from 'child_process';
import { v4 as uuidv4 } from 'uuid';
import {
  AnalysisResult,
  ProjectType,
  DependencyInfo,
  BundleStats,
  HealthBreakdown,
  DependencyGraph,
} from '../types';
import { parseBundleDirectory, buildTreemapData } from './bundle-parser';
import { generateSuggestions } from './ai-suggestions';

const KB = 1024;
const MB = 1024 * KB;

const KNOWN_PACKAGE_SIZES: Record<string, number> = {
  react: 42 * KB,
  'react-dom': 130 * KB,
  'react-router-dom': 30 * KB,
  moment: 290 * KB,
  'moment-timezone': 190 * KB,
  lodash: 71 * KB,
  'lodash-es': 70 * KB,
  axios: 14 * KB,
  '@mui/material': 350 * KB,
  '@mui/icons-material': 520 * KB,
  '@material-ui/core': 320 * KB,
  '@material-ui/icons': 500 * KB,
  antd: 900 * KB,
  bootstrap: 60 * KB,
  jquery: 30 * KB,
  'chart.js': 200 * KB,
  recharts: 150 * KB,
  d3: 250 * KB,
  '@apollo/client': 100 * KB,
  redux: 7 * KB,
  'react-redux': 22 * KB,
  '@reduxjs/toolkit': 35 * KB,
  'framer-motion': 95 * KB,
  gsap: 80 * KB,
  three: 600 * KB,
  firebase: 400 * KB,
  'aws-amplify': 800 * KB,
  'react-icons': 120 * KB,
  uuid: 7 * KB,
  'crypto-js': 40 * KB,
  'date-fns': 80 * KB,
  dayjs: 7 * KB,
  luxon: 68 * KB,
  immer: 16 * KB,
  zustand: 8 * KB,
  'react-query': 40 * KB,
  '@tanstack/react-query': 40 * KB,
  'react-hook-form': 25 * KB,
  zod: 12 * KB,
  yup: 20 * KB,
  classnames: 1 * KB,
  clsx: 1 * KB,
  'styled-components': 35 * KB,
  '@emotion/react': 20 * KB,
  '@emotion/styled': 12 * KB,
};

function detectProjectType(projectDir: string): ProjectType {
  const pkgPath = path.join(projectDir, 'package.json');
  if (!fs.existsSync(pkgPath)) return 'unknown';

  const pkg = fs.readJsonSync(pkgPath);
  const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };

  if (fs.existsSync(path.join(projectDir, 'next.config.js')) || fs.existsSync(path.join(projectDir, 'next.config.ts')) || allDeps['next']) {
    return 'nextjs';
  }

  if (fs.existsSync(path.join(projectDir, 'vite.config.ts')) || fs.existsSync(path.join(projectDir, 'vite.config.js')) || allDeps['vite']) {
    return 'vite';
  }

  if (allDeps['react-scripts'] || pkg.scripts?.build?.includes('react-scripts')) {
    return 'cra';
  }

  if (
    fs.existsSync(path.join(projectDir, 'webpack.config.js')) ||
    fs.existsSync(path.join(projectDir, 'webpack.config.ts')) ||
    allDeps['webpack']
  ) {
    return 'webpack';
  }

  return 'unknown';
}

function getBuildCommand(projectType: ProjectType, pkg: Record<string, unknown>): string {
  const scripts = (pkg.scripts as Record<string, string>) || {};
  if (scripts.build) return 'npm run build';

  switch (projectType) {
    case 'cra': return 'npx react-scripts build';
    case 'vite': return 'npx vite build';
    case 'nextjs': return 'npx next build';
    default: return 'npm run build';
  }
}

async function runBuild(
  projectDir: string,
  command: string,
  onProgress: (msg: string, pct: number) => void,
): Promise<boolean> {
  return new Promise((resolve) => {
    onProgress('Installing dependencies…', 35);
    try {
      execSync('npm install --prefer-offline --no-audit --no-fund', {
        cwd: projectDir,
        stdio: 'ignore',
        timeout: 3 * 60 * 1000,
      });
    } catch {
      resolve(false);
      return;
    }

    onProgress('Running production build…', 60);
    const [cmd, ...args] = command.split(' ');
    const child = spawn(cmd, args, {
      cwd: projectDir,
      env: { ...process.env, CI: 'false', NODE_ENV: 'production' },
      stdio: 'ignore',
      timeout: 3 * 60 * 1000,
    });

    child.on('close', (code) => resolve(code === 0));
    child.on('error', () => resolve(false));
  });
}

function parseDependencies(pkg: Record<string, unknown>): DependencyInfo[] {
  const deps: DependencyInfo[] = [];
  const seen = new Set<string>();

  const addDeps = (obj: Record<string, string> | undefined, isDev: boolean) => {
    if (!obj) return;
    for (const [name, version] of Object.entries(obj)) {
      const estimatedSize = KNOWN_PACKAGE_SIZES[name] ?? 10 * KB;
      const isDuplicate = seen.has(name);
      seen.add(name);

      deps.push({
        name,
        version: version.replace(/[\^~>=<]/, ''),
        estimatedSize,
        estimatedGzippedSize: Math.round(estimatedSize * 0.28),
        isDuplicate,
        isDevDependency: isDev,
        category: categorizePackage(name),
      });
    }
  };

  addDeps(pkg.dependencies as Record<string, string>, false);
  addDeps(pkg.devDependencies as Record<string, string>, true);

  deps.sort((a, b) => b.estimatedSize - a.estimatedSize);
  return deps;
}

function categorizePackage(name: string): string {
  if (['react', 'react-dom', 'react-router-dom', 'next', 'vue', 'angular'].some(n => name.startsWith(n))) return 'framework';
  if (['moment', 'date-fns', 'dayjs', 'luxon'].includes(name)) return 'date';
  if (['axios', 'fetch', 'ky', 'got', 'superagent'].includes(name)) return 'http';
  if (name.startsWith('@mui') || name.startsWith('antd') || name.startsWith('@ant') || name.startsWith('bootstrap')) return 'ui';
  if (['lodash', 'lodash-es', 'ramda', 'underscore'].includes(name)) return 'utility';
  if (['redux', 'zustand', 'jotai', 'recoil', 'mobx', 'immer'].some(n => name.includes(n))) return 'state';
  if (['recharts', 'd3', 'chart.js', 'highcharts', 'victory'].some(n => name.includes(n))) return 'chart';
  if (['typescript', 'eslint', 'prettier', 'jest', 'vitest', 'webpack', 'vite', 'rollup', 'babel'].some(n => name.includes(n))) return 'dev';
  return 'other';
}

function buildDependencyGraph(deps: DependencyInfo[]): DependencyGraph {
  const frameworkDeps = deps.filter(d => d.category === 'framework').slice(0, 3);
  const otherDeps = deps.filter(d => d.category !== 'framework' && !d.isDevDependency).slice(0, 15);

  const nodes = [...frameworkDeps, ...otherDeps].map(d => ({
    id: d.name,
    name: d.name,
    version: d.version,
    size: d.estimatedSize,
    dependencies: [],
  }));

  const edges = otherDeps.slice(0, 10).map(d => ({
    source: frameworkDeps[0]?.name ?? 'react',
    target: d.name,
  }));

  return { nodes, edges };
}

function calculateHealthScore(
  deps: DependencyInfo[],
  stats: BundleStats,
): { score: number; breakdown: HealthBreakdown } {
  let bundleSizeScore = 25;
  const total = stats.totalSize || deps.reduce((s, d) => s + (d.isDevDependency ? 0 : d.estimatedSize), 0);

  if (total > 3 * MB) bundleSizeScore = 0;
  else if (total > 2 * MB) bundleSizeScore = 5;
  else if (total > MB) bundleSizeScore = 10;
  else if (total > 500 * KB) bundleSizeScore = 15;
  else if (total > 250 * KB) bundleSizeScore = 20;

  const duplicateCount = deps.filter(d => d.isDuplicate).length;
  let duplicatesScore = 25;
  if (duplicateCount > 10) duplicatesScore = 0;
  else if (duplicateCount > 6) duplicatesScore = 5;
  else if (duplicateCount > 3) duplicatesScore = 10;
  else if (duplicateCount > 1) duplicatesScore = 15;
  else if (duplicateCount === 1) duplicatesScore = 20;

  let treeShakingScore = 25;
  const hasLodash = deps.some(d => d.name === 'lodash');
  const hasMoment = deps.some(d => d.name === 'moment');
  const hasAntd = deps.some(d => d.name === 'antd');
  const hasMuiIcons = deps.some(d => d.name === '@mui/icons-material');
  if (hasLodash) treeShakingScore -= 8;
  if (hasMoment) treeShakingScore -= 8;
  if (hasAntd) treeShakingScore -= 5;
  if (hasMuiIcons) treeShakingScore -= 4;
  treeShakingScore = Math.max(0, treeShakingScore);

  const jsChunks = stats.chunks.filter(c => c.type !== 'css');
  let codeSplittingScore = 0;
  if (jsChunks.length >= 5) codeSplittingScore = 25;
  else if (jsChunks.length >= 3) codeSplittingScore = 18;
  else if (jsChunks.length === 2) codeSplittingScore = 12;
  else if (jsChunks.length === 1) codeSplittingScore = 5;
  else codeSplittingScore = 10; // no build yet – neutral

  const score = Math.min(100, bundleSizeScore + duplicatesScore + treeShakingScore + codeSplittingScore);

  return {
    score,
    breakdown: {
      bundleSize: bundleSizeScore,
      duplicates: duplicatesScore,
      treeShaking: treeShakingScore,
      codeSplitting: codeSplittingScore,
    },
  };
}

export async function analyzeProject(
  projectDir: string,
  onProgress: (stage: string, pct: number, msg: string) => void,
  runBuildFlag = false,
): Promise<AnalysisResult> {
  onProgress('detect', 10, 'Detecting project type…');

  const pkgPath = path.join(projectDir, 'package.json');
  const pkg = fs.existsSync(pkgPath) ? await fs.readJson(pkgPath) : {};
  const projectType = detectProjectType(projectDir);
  const projectName = (pkg.name as string) || path.basename(projectDir);

  onProgress('deps', 25, 'Analyzing dependencies…');
  const dependencies = parseDependencies(pkg);

  let buildSuccess = false;
  if (runBuildFlag) {
    const buildCmd = getBuildCommand(projectType, pkg);
    onProgress('build', 30, `Running build: ${buildCmd}`);
    buildSuccess = await runBuild(projectDir, buildCmd, (msg, pct) => onProgress('build', pct, msg));
  }

  onProgress('bundle', 75, 'Parsing bundle artifacts…');
  const parsedStats = await parseBundleDirectory(projectDir);

  const bundleStats: BundleStats = parsedStats ?? {
    totalSize: dependencies.filter(d => !d.isDevDependency).reduce((s, d) => s + d.estimatedSize, 0),
    totalGzippedSize: 0,
    jsSize: 0,
    cssSize: 0,
    assetSize: 0,
    chunks: [],
    assets: [],
    buildDir: '',
  };

  onProgress('score', 88, 'Calculating bundle health score…');
  const { score, breakdown } = calculateHealthScore(dependencies, bundleStats);

  onProgress('ai', 92, 'Generating AI optimization suggestions…');
  const suggestions = await generateSuggestions(dependencies, bundleStats, score);

  onProgress('graph', 97, 'Building dependency graph…');
  const dependencyGraph = buildDependencyGraph(dependencies);
  const treemapData = buildTreemapData(bundleStats.chunks, dependencies);

  onProgress('done', 100, 'Analysis complete!');

  return {
    id: uuidv4(),
    projectName,
    projectType,
    analyzedAt: new Date().toISOString(),
    buildSuccess,
    bundleStats,
    dependencies,
    suggestions,
    healthScore: score,
    healthBreakdown: breakdown,
    dependencyGraph,
    treemapData,
    rawPackageJson: pkg as Record<string, unknown>,
  };
}

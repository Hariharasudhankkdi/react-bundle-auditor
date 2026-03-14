import fs from 'fs-extra';
import path from 'path';
import zlib from 'zlib';
import { BundleStats, ChunkInfo, AssetInfo } from '../types';

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.ico', '.avif']);
const FONT_EXTENSIONS = new Set(['.woff', '.woff2', '.ttf', '.eot', '.otf']);

function estimateGzip(size: number): number {
  return Math.round(size * 0.28);
}

function getChunkType(filename: string): ChunkInfo['type'] {
  const lower = filename.toLowerCase();
  if (lower.includes('vendor') || lower.includes('node_modules')) return 'vendor';
  if (lower.endsWith('.css')) return 'css';
  if (lower.includes('chunk') || lower.includes('lazy') || lower.includes('async')) return 'chunk';
  if (lower.includes('main') || lower.includes('index') || lower.includes('app')) return 'main';
  return 'chunk';
}

async function scanDirectory(dir: string, baseDir: string, chunks: ChunkInfo[], assets: AssetInfo[]): Promise<void> {
  const entries = await fs.readdir(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relativePath = path.relative(baseDir, fullPath);

    if (entry.isDirectory()) {
      if (!['node_modules', '.git', 'source_maps'].includes(entry.name)) {
        await scanDirectory(fullPath, baseDir, chunks, assets);
      }
      continue;
    }

    const ext = path.extname(entry.name).toLowerCase();
    const stat = await fs.stat(fullPath);
    const size = stat.size;

    if (ext === '.js' || ext === '.mjs' || ext === '.cjs') {
      chunks.push({
        name: entry.name,
        size,
        gzippedSize: estimateGzip(size),
        type: getChunkType(entry.name),
        path: relativePath,
      });
    } else if (ext === '.css') {
      chunks.push({
        name: entry.name,
        size,
        gzippedSize: estimateGzip(size),
        type: 'css',
        path: relativePath,
      });
    } else if (IMAGE_EXTENSIONS.has(ext)) {
      assets.push({ name: entry.name, size, type: 'image' });
    } else if (FONT_EXTENSIONS.has(ext)) {
      assets.push({ name: entry.name, size, type: 'font' });
    }
  }
}

export async function parseBundleDirectory(projectDir: string): Promise<BundleStats | null> {
  const candidateDirs = ['build', 'dist', '.next/static', 'out'];

  for (const candidate of candidateDirs) {
    const fullPath = path.join(projectDir, candidate);
    if (await fs.pathExists(fullPath)) {
      const chunks: ChunkInfo[] = [];
      const assets: AssetInfo[] = [];

      await scanDirectory(fullPath, fullPath, chunks, assets);

      if (chunks.length === 0) continue;

      const jsChunks = chunks.filter(c => c.type !== 'css');
      const cssChunks = chunks.filter(c => c.type === 'css');

      const totalSize = chunks.reduce((s, c) => s + c.size, 0) + assets.reduce((s, a) => s + a.size, 0);
      const totalGzippedSize = chunks.reduce((s, c) => s + c.gzippedSize, 0);
      const jsSize = jsChunks.reduce((s, c) => s + c.size, 0);
      const cssSize = cssChunks.reduce((s, c) => s + c.size, 0);
      const assetSize = assets.reduce((s, a) => s + a.size, 0);

      chunks.sort((a, b) => b.size - a.size);

      return {
        totalSize,
        totalGzippedSize,
        jsSize,
        cssSize,
        assetSize,
        chunks,
        assets,
        buildDir: candidate,
      };
    }
  }

  return null;
}

interface TreemapNode { name: string; size?: number; children?: TreemapNode[] }

export function buildTreemapData(chunks: ChunkInfo[], dependencies: Array<{ name: string; estimatedSize: number }>): TreemapNode[] {
  const jsChunks = chunks.filter(c => c.type !== 'css');
  const cssChunks = chunks.filter(c => c.type === 'css');

  const topDeps = dependencies
    .filter(d => d.estimatedSize > 0)
    .sort((a, b) => b.estimatedSize - a.estimatedSize)
    .slice(0, 20)
    .map(d => ({ name: d.name, size: d.estimatedSize }));

  const result = [];

  if (jsChunks.length > 0) {
    result.push({
      name: 'JavaScript',
      children: jsChunks.map(c => ({ name: c.name, size: c.size })),
    });
  }

  if (cssChunks.length > 0) {
    result.push({
      name: 'CSS',
      children: cssChunks.map(c => ({ name: c.name, size: c.size })),
    });
  }

  if (topDeps.length > 0) {
    result.push({ name: 'Dependencies', children: topDeps });
  }

  return result;
}

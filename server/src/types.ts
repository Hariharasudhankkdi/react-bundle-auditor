export type ProjectType = 'cra' | 'vite' | 'nextjs' | 'webpack' | 'unknown';
export type ImpactLevel = 'low' | 'medium' | 'high';
export type SuggestionCategory = 'dependency' | 'code-splitting' | 'tree-shaking' | 'assets' | 'general';
export type AnalysisStatus = 'pending' | 'running' | 'complete' | 'error';

export interface ChunkInfo {
  name: string;
  size: number;
  gzippedSize: number;
  type: 'main' | 'vendor' | 'chunk' | 'css' | 'asset';
  path: string;
}

export interface AssetInfo {
  name: string;
  size: number;
  type: string;
}

export interface BundleStats {
  totalSize: number;
  totalGzippedSize: number;
  jsSize: number;
  cssSize: number;
  assetSize: number;
  chunks: ChunkInfo[];
  assets: AssetInfo[];
  buildDir: string;
}

export interface DependencyInfo {
  name: string;
  version: string;
  estimatedSize: number;
  estimatedGzippedSize: number;
  isDuplicate: boolean;
  isDevDependency: boolean;
  category: string;
}

export interface AISuggestion {
  id: string;
  title: string;
  description: string;
  impact: ImpactLevel;
  estimatedSavings: number;
  category: SuggestionCategory;
  codeExample?: string;
  packageName?: string;
  replacement?: string;
}

export interface HealthBreakdown {
  bundleSize: number;
  duplicates: number;
  treeShaking: number;
  codeSplitting: number;
}

export interface DependencyNode {
  id: string;
  name: string;
  version: string;
  size: number;
  dependencies: string[];
}

export interface DependencyGraph {
  nodes: DependencyNode[];
  edges: Array<{ source: string; target: string }>;
}

export interface AnalysisResult {
  id: string;
  projectName: string;
  projectType: ProjectType;
  analyzedAt: string;
  buildSuccess: boolean;
  bundleStats: BundleStats;
  dependencies: DependencyInfo[];
  suggestions: AISuggestion[];
  healthScore: number;
  healthBreakdown: HealthBreakdown;
  dependencyGraph: DependencyGraph;
  treemapData: TreemapNode[];
  rawPackageJson?: Record<string, unknown>;
}

export interface TreemapNode {
  name: string;
  size?: number;
  children?: TreemapNode[];
}

export interface ProgressEvent {
  jobId: string;
  stage: string;
  progress: number;
  message: string;
}

export interface AnalysisJob {
  id: string;
  status: AnalysisStatus;
  result?: AnalysisResult;
  error?: string;
  createdAt: string;
}

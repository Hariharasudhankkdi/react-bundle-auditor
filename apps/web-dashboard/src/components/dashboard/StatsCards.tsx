import { motion } from 'framer-motion';
import { Package, FileCode, Layers, Lightbulb } from 'lucide-react';
import { AnalysisResult } from '../../types';

function formatSize(bytes: number): string {
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

const PROJECT_TYPE_LABELS: Record<string, string> = {
  cra: 'Create React App',
  vite: 'Vite',
  nextjs: 'Next.js',
  webpack: 'Custom Webpack',
  unknown: 'Unknown',
};

interface CardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  color: string;
  delay: number;
}

function StatCard({ icon, label, value, sub, color, delay }: CardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4 }}
      className="card p-5 flex items-start gap-4"
    >
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${color}`}>
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-xs text-slate-500 uppercase tracking-wider font-medium mb-1">{label}</div>
        <div className="text-2xl font-bold text-slate-100 truncate">{value}</div>
        {sub && <div className="text-xs text-slate-500 mt-0.5">{sub}</div>}
      </div>
    </motion.div>
  );
}

export default function StatsCards({ result }: { result: AnalysisResult }) {
  const highSuggestions = result.suggestions.filter(s => s.impact === 'high').length;
  const totalSavings = result.suggestions.reduce((s, sug) => s + sug.estimatedSavings, 0);

  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
      <StatCard
        icon={<FileCode className="w-5 h-5 text-indigo-400" />}
        label="Total Size"
        value={formatSize(result.bundleStats.totalSize)}
        sub={result.bundleStats.totalGzippedSize > 0 ? `${formatSize(result.bundleStats.totalGzippedSize)} gzipped` : 'estimated'}
        color="bg-indigo-500/15"
        delay={0}
      />
      <StatCard
        icon={<FileCode className="w-5 h-5 text-cyan-400" />}
        label="JavaScript"
        value={formatSize(result.bundleStats.jsSize)}
        sub={`${result.bundleStats.chunks.filter(c => c.type !== 'css').length} chunks`}
        color="bg-cyan-500/15"
        delay={0.05}
      />
      <StatCard
        icon={<FileCode className="w-5 h-5 text-pink-400" />}
        label="CSS"
        value={formatSize(result.bundleStats.cssSize)}
        sub={`${result.bundleStats.chunks.filter(c => c.type === 'css').length} files`}
        color="bg-pink-500/15"
        delay={0.1}
      />
      <StatCard
        icon={<Package className="w-5 h-5 text-purple-400" />}
        label="Dependencies"
        value={String(result.dependencies.filter(d => !d.isDevDependency).length)}
        sub={`${result.dependencies.filter(d => d.isDevDependency).length} dev`}
        color="bg-purple-500/15"
        delay={0.15}
      />
      <StatCard
        icon={<Layers className="w-5 h-5 text-amber-400" />}
        label="Project Type"
        value={PROJECT_TYPE_LABELS[result.projectType] ?? 'Unknown'}
        sub={result.buildSuccess ? '✓ Built' : 'Package analysis'}
        color="bg-amber-500/15"
        delay={0.2}
      />
      <StatCard
        icon={<Lightbulb className="w-5 h-5 text-green-400" />}
        label="Suggestions"
        value={`${result.suggestions.length}`}
        sub={`${highSuggestions} high impact · ~${formatSize(totalSavings)} savings`}
        color="bg-green-500/15"
        delay={0.25}
      />
    </div>
  );
}

export { formatSize };

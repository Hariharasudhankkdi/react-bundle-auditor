import { useState, useCallback, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft, FileCode, FileJson,
  GitBranch, Calendar, CheckCircle, XCircle,
} from 'lucide-react';
import { AnalysisResult } from '../types';
import { getAnalysisResult, getReportUrl } from '../api/client';
import AnalysisProgress from '../components/AnalysisProgress';
import HealthScore from '../components/dashboard/HealthScore';
import StatsCards from '../components/dashboard/StatsCards';
import BundleTreemap from '../components/dashboard/BundleTreemap';
import { ChunkSizeChart, DependencySizeChart } from '../components/dashboard/BundleSizeChart';
import DependencyTable from '../components/dashboard/DependencyTable';
import SuggestionsList from '../components/suggestions/SuggestionsList';

const PROJECT_TYPE_LABELS: Record<string, string> = {
  cra: 'Create React App',
  vite: 'Vite',
  nextjs: 'Next.js',
  webpack: 'Custom Webpack',
  unknown: 'Unknown',
};

type Tab = 'overview' | 'bundles' | 'dependencies' | 'suggestions';

const TABS: { id: Tab; label: string; badge?: (r: AnalysisResult) => string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'bundles', label: 'Bundles' },
  { id: 'dependencies', label: 'Dependencies', badge: r => String(r.dependencies.filter(d => !d.isDevDependency).length) },
  { id: 'suggestions', label: 'AI Suggestions', badge: r => String(r.suggestions.length) },
];

export default function Results() {
  const { jobId } = useParams<{ jobId: string }>();
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState('');
  const [analyzing, setAnalyzing] = useState(true);
  const [tab, setTab] = useState<Tab>('overview');

  const handleComplete = useCallback((res: AnalysisResult) => {
    setResult(res);
    setAnalyzing(false);
  }, []);

  const handleError = useCallback((msg: string) => {
    setError(msg);
    setAnalyzing(false);
  }, []);

  useEffect(() => {
    if (!jobId) return;
    getAnalysisResult(jobId)
      .then(res => { setResult(res); setAnalyzing(false); })
      .catch(() => {});
  }, [jobId]);

  if (!jobId) return null;

  if (analyzing && !result) {
    return (
      <main className="max-w-2xl mx-auto px-4 py-20">
        <AnalysisProgress
          jobId={jobId}
          onComplete={handleComplete}
          onError={handleError}
        />
        {error && (
          <div className="mt-8 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm text-center">
            {error}
            <div className="mt-3">
              <Link to="/" className="btn-secondary text-sm inline-flex items-center gap-2">
                <ArrowLeft className="w-4 h-4" /> Try Again
              </Link>
            </div>
          </div>
        )}
      </main>
    );
  }

  if (!result) {
    return (
      <main className="max-w-2xl mx-auto px-4 py-20 text-center">
        <XCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-slate-200 mb-2">Analysis Failed</h2>
        <p className="text-slate-500 text-sm mb-6">{error || 'Something went wrong. Please try again.'}</p>
        <Link to="/" className="btn-primary inline-flex items-center gap-2">
          <ArrowLeft className="w-4 h-4" /> New Analysis
        </Link>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-wrap items-start gap-4 mb-8">
        <Link to="/" className="flex items-center gap-2 text-slate-400 hover:text-slate-200 text-sm transition-colors mt-1">
          <ArrowLeft className="w-4 h-4" /> New Analysis
        </Link>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-3 mb-2">
            <h1 className="text-2xl font-bold text-slate-100 truncate">{result.projectName}</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/15 text-indigo-400 border border-indigo-500/20">
              {PROJECT_TYPE_LABELS[result.projectType]}
            </span>
            {result.buildSuccess ? (
              <span className="flex items-center gap-1 text-xs text-green-400">
                <CheckCircle className="w-3 h-3" /> Built
              </span>
            ) : (
              <span className="flex items-center gap-1 text-xs text-slate-500">
                <FileCode className="w-3 h-3" /> Package analysis
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {new Date(result.analyzedAt).toLocaleString()}
            </span>
            <span className="flex items-center gap-1">
              <GitBranch className="w-3 h-3" />
              ID: {result.id.slice(0, 8)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <a
            href={getReportUrl(jobId, 'html')}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary text-sm flex items-center gap-1.5"
          >
            <FileCode className="w-3.5 h-3.5" /> HTML Report
          </a>
          <a
            href={getReportUrl(jobId, 'json')}
            download
            className="btn-secondary text-sm flex items-center gap-1.5"
          >
            <FileJson className="w-3.5 h-3.5" /> JSON
          </a>
        </div>
      </div>

      <div className="flex items-center gap-1 mb-8 border-b border-slate-800">
        {TABS.map(t => {
          const badge = t.badge?.(result);
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`relative flex items-center gap-1.5 px-4 py-3 text-sm font-medium transition-all border-b-2 -mb-px ${
                tab === t.id
                  ? 'text-indigo-400 border-indigo-500'
                  : 'text-slate-500 border-transparent hover:text-slate-300'
              }`}
            >
              {t.label}
              {badge && (
                <span className={`px-1.5 py-0.5 rounded-full text-xs ${
                  tab === t.id ? 'bg-indigo-500/20 text-indigo-400' : 'bg-slate-700 text-slate-400'
                }`}>
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {tab === 'overview' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
          <StatsCards result={result} />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <HealthScore score={result.healthScore} breakdown={result.healthBreakdown} />
            <div className="lg:col-span-2">
              <BundleTreemap data={result.treemapData} />
            </div>
          </div>
          {result.suggestions.slice(0, 3).length > 0 && (
            <div>
              <h2 className="text-base font-semibold text-slate-300 mb-3 flex items-center justify-between">
                Top AI Suggestions
                <button onClick={() => setTab('suggestions')} className="text-xs text-indigo-400 hover:text-indigo-300">
                  View all {result.suggestions.length} →
                </button>
              </h2>
              <SuggestionsList suggestions={result.suggestions.slice(0, 3)} />
            </div>
          )}
        </motion.div>
      )}

      {tab === 'bundles' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ChunkSizeChart chunks={result.bundleStats.chunks} />
            <DependencySizeChart dependencies={result.dependencies} />
          </div>
          <BundleTreemap data={result.treemapData} />
        </motion.div>
      )}

      {tab === 'dependencies' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <DependencyTable dependencies={result.dependencies} />
        </motion.div>
      )}

      {tab === 'suggestions' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-200 mb-1">AI Optimization Suggestions</h2>
            <p className="text-sm text-slate-500">
              {result.suggestions.filter(s => s.impact === 'high').length} high impact ·{' '}
              {result.suggestions.filter(s => s.impact === 'medium').length} medium ·{' '}
              {result.suggestions.filter(s => s.impact === 'low').length} low
            </p>
          </div>
          <SuggestionsList suggestions={result.suggestions} />
        </motion.div>
      )}
    </main>
  );
}

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronRight, Zap, TrendingDown, Package, Layers, Settings } from 'lucide-react';
import { AISuggestion, SuggestionCategory } from '../../types';
import clsx from 'clsx';

function formatBytes(bytes: number): string {
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

const IMPACT_STYLES = {
  high: {
    badge: 'impact-badge-high',
    border: 'border-l-red-500',
    filterDot: 'bg-red-500',
    label: 'HIGH',
  },
  medium: {
    badge: 'impact-badge-medium',
    border: 'border-l-orange-500',
    filterDot: 'bg-orange-400',
    label: 'MED',
  },
  low: {
    badge: 'impact-badge-low',
    border: 'border-l-green-500',
    filterDot: 'bg-green-400',
    label: 'LOW',
  },
} as const;

const CATEGORY_ICONS: Record<SuggestionCategory, React.ReactNode> = {
  dependency: <Package className="w-4 h-4" />,
  'code-splitting': <Layers className="w-4 h-4" />,
  'tree-shaking': <TrendingDown className="w-4 h-4" />,
  assets: <Settings className="w-4 h-4" />,
  general: <Zap className="w-4 h-4" />,
};

function SuggestionCard({ suggestion, index }: { suggestion: AISuggestion; index: number }) {
  const [expanded, setExpanded] = useState(false);
  const { badge, border, label } = IMPACT_STYLES[suggestion.impact];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06 }}
      className={clsx('card border-l-4 overflow-hidden', border)}
    >
      <button
        className="w-full text-left p-5 hover:bg-slate-700/20 transition-colors"
        onClick={() => setExpanded(e => !e)}
      >
        <div className="flex items-start gap-3">
          <div className="mt-0.5 text-slate-500">
            {CATEGORY_ICONS[suggestion.category]}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className={clsx('px-2 py-0.5 rounded-full text-xs font-bold border', badge)}>
                {label}
              </span>
              <span className="px-2 py-0.5 rounded-full text-xs bg-slate-700/50 text-slate-500 capitalize">
                {suggestion.category.replace('-', ' ')}
              </span>
              {suggestion.estimatedSavings > 0 && (
                <span className="flex items-center gap-1 text-xs text-green-400 font-semibold">
                  <TrendingDown className="w-3 h-3" />
                  ~{formatBytes(suggestion.estimatedSavings)} savings
                </span>
              )}
            </div>
            <h4 className="font-semibold text-slate-100 text-sm leading-snug">{suggestion.title}</h4>
            <p className="text-slate-400 text-xs mt-1.5 leading-relaxed">{suggestion.description}</p>
          </div>
          <div className="flex-shrink-0 mt-0.5 text-slate-500">
            {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </div>
        </div>
      </button>

      <AnimatePresence>
        {expanded && suggestion.codeExample && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="mx-5 mb-5 rounded-xl overflow-hidden border border-slate-700/50">
              <div className="px-4 py-2 bg-slate-900/50 border-b border-slate-700/50 flex items-center gap-2">
                <div className="flex gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-red-500/60" />
                  <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/60" />
                  <div className="w-2.5 h-2.5 rounded-full bg-green-500/60" />
                </div>
                <span className="text-xs text-slate-600 font-mono">example.tsx</span>
              </div>
              <pre className="p-4 text-xs font-mono text-slate-300 overflow-x-auto bg-slate-900/30 leading-relaxed">
                <code>{suggestion.codeExample}</code>
              </pre>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

const FILTER_OPTIONS = ['all', 'high', 'medium', 'low'] as const;
type Filter = typeof FILTER_OPTIONS[number];

export default function SuggestionsList({ suggestions }: { suggestions: AISuggestion[] }) {
  const [filter, setFilter] = useState<Filter>('all');

  const filtered = filter === 'all' ? suggestions : suggestions.filter(s => s.impact === filter);
  const counts = {
    all: suggestions.length,
    high: suggestions.filter(s => s.impact === 'high').length,
    medium: suggestions.filter(s => s.impact === 'medium').length,
    low: suggestions.filter(s => s.impact === 'low').length,
  };

  if (suggestions.length === 0) {
    return (
      <div className="card p-8 text-center">
        <Zap className="w-10 h-10 text-green-400 mx-auto mb-3" />
        <h3 className="font-semibold text-slate-200 mb-1">No suggestions!</h3>
        <p className="text-slate-500 text-sm">Your bundle looks well optimized.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-5">
        {FILTER_OPTIONS.map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={clsx(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all border',
              filter === f
                ? 'bg-indigo-600 border-indigo-500 text-white'
                : 'bg-slate-800/50 border-slate-700/50 text-slate-400 hover:text-slate-200 hover:border-slate-600',
            )}
          >
            {f !== 'all' && <div className={clsx('w-1.5 h-1.5 rounded-full', IMPACT_STYLES[f as 'high' | 'medium' | 'low']?.filterDot)} />}
            <span className="capitalize">{f}</span>
            <span className="text-xs opacity-60">({counts[f]})</span>
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {filtered.map((s, i) => (
          <SuggestionCard key={s.id} suggestion={s} index={i} />
        ))}
      </div>
    </div>
  );
}

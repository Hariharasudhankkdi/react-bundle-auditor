import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronUp, AlertTriangle } from 'lucide-react';
import { DependencyInfo } from '../../types';
import clsx from 'clsx';

function formatBytes(bytes: number): string {
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

const CATEGORY_COLORS: Record<string, string> = {
  framework: 'bg-indigo-500/20 text-indigo-400',
  ui: 'bg-pink-500/20 text-pink-400',
  utility: 'bg-amber-500/20 text-amber-400',
  state: 'bg-purple-500/20 text-purple-400',
  date: 'bg-cyan-500/20 text-cyan-400',
  http: 'bg-green-500/20 text-green-400',
  chart: 'bg-orange-500/20 text-orange-400',
  dev: 'bg-slate-500/20 text-slate-400',
  other: 'bg-slate-600/20 text-slate-500',
};

type SortKey = 'name' | 'estimatedSize' | 'category';
type SortDir = 'asc' | 'desc';

export default function DependencyTable({ dependencies }: { dependencies: DependencyInfo[] }) {
  const [sortKey, setSortKey] = useState<SortKey>('estimatedSize');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [showDev, setShowDev] = useState(false);
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 12;

  const filtered = dependencies.filter(d => showDev || !d.isDevDependency);
  const sorted = [...filtered].sort((a, b) => {
    const av = a[sortKey];
    const bv = b[sortKey];
    const cmp = typeof av === 'number' ? av - (bv as number) : String(av).localeCompare(String(bv));
    return sortDir === 'desc' ? -cmp : cmp;
  });

  const pages = Math.ceil(sorted.length / PAGE_SIZE);
  const visible = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('desc'); }
  }

  function SortIcon({ k }: { k: SortKey }) {
    if (sortKey !== k) return <ChevronDown className="w-3 h-3 text-slate-600" />;
    return sortDir === 'desc'
      ? <ChevronDown className="w-3 h-3 text-indigo-400" />
      : <ChevronUp className="w-3 h-3 text-indigo-400" />;
  }

  return (
    <div className="card overflow-hidden">
      <div className="p-5 pb-4 flex items-center justify-between border-b border-slate-700/50">
        <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">
          Dependencies
          <span className="ml-2 text-slate-600 normal-case font-normal text-xs">({filtered.length} packages)</span>
        </h3>
        <label className="flex items-center gap-2 text-xs text-slate-500 cursor-pointer hover:text-slate-300 transition-colors">
          <input
            type="checkbox"
            checked={showDev}
            onChange={e => { setShowDev(e.target.checked); setPage(0); }}
            className="rounded"
          />
          Show dev deps
        </label>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700/50">
              {[
                { key: 'name', label: 'Package' },
                { key: 'category', label: 'Category' },
                { key: 'estimatedSize', label: 'Est. Size' },
              ].map(({ key, label }) => (
                <th
                  key={key}
                  onClick={() => toggleSort(key as SortKey)}
                  className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider cursor-pointer hover:text-slate-300 transition-colors select-none"
                >
                  <div className="flex items-center gap-1">
                    {label}
                    <SortIcon k={key as SortKey} />
                  </div>
                </th>
              ))}
              <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Version</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Flags</th>
            </tr>
          </thead>
          <tbody>
            <AnimatePresence mode="wait">
              {visible.map((dep, i) => (
                <motion.tr
                  key={dep.name}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.02 }}
                  className="border-b border-slate-800/60 hover:bg-slate-700/20 transition-colors"
                >
                  <td className="px-4 py-3 font-mono text-slate-200 text-xs">
                    {dep.name}
                  </td>
                  <td className="px-4 py-3">
                    <span className={clsx('px-2 py-0.5 rounded-full text-xs font-medium', CATEGORY_COLORS[dep.category] ?? CATEGORY_COLORS.other)}>
                      {dep.category}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-300 text-xs">
                    <div>{formatBytes(dep.estimatedSize)}</div>
                    <div className="text-slate-600">{formatBytes(dep.estimatedGzippedSize)} gz</div>
                  </td>
                  <td className="px-4 py-3 text-slate-500 text-xs font-mono">{dep.version}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5 flex-wrap">
                      {dep.isDevDependency && (
                        <span className="px-1.5 py-0.5 rounded text-xs bg-slate-700/50 text-slate-500">dev</span>
                      )}
                      {dep.isDuplicate && (
                        <span className="flex items-center gap-1 px-1.5 py-0.5 rounded text-xs bg-yellow-500/15 text-yellow-400">
                          <AlertTriangle className="w-2.5 h-2.5" /> dup
                        </span>
                      )}
                    </div>
                  </td>
                </motion.tr>
              ))}
            </AnimatePresence>
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-700/50">
          <span className="text-xs text-slate-500">
            {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, sorted.length)} of {sorted.length}
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage(p => Math.max(0, p - 1))}
              disabled={page === 0}
              className="btn-secondary text-xs py-1 px-2.5 disabled:opacity-30"
            >
              Prev
            </button>
            <button
              onClick={() => setPage(p => Math.min(pages - 1, p + 1))}
              disabled={page >= pages - 1}
              className="btn-secondary text-xs py-1 px-2.5 disabled:opacity-30"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

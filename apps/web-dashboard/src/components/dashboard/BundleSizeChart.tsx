import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import { ChunkInfo, DependencyInfo } from '../../types';

function formatBytes(bytes: number): string {
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

const CHUNK_COLORS: Record<string, string> = {
  main: '#6366f1',
  vendor: '#8b5cf6',
  chunk: '#06b6d4',
  css: '#ec4899',
  asset: '#f59e0b',
};

interface ChunkChartProps { chunks: ChunkInfo[] }
interface DepChartProps { dependencies: DependencyInfo[] }

function CustomTooltip({ active, payload, label }: {
  active?: boolean;
  payload?: Array<{ value: number; name: string; color: string }>;
  label?: string;
}) {
  if (!active || !payload?.[0]) return null;
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm shadow-xl max-w-xs">
      <p className="text-slate-200 font-medium truncate mb-1">{label}</p>
      {payload.map((p) => (
        <p key={p.name} style={{ color: p.color }}>
          {p.name}: {formatBytes(p.value)}
        </p>
      ))}
    </div>
  );
}

export function ChunkSizeChart({ chunks }: ChunkChartProps) {
  if (chunks.length === 0) {
    return (
      <div className="card p-6">
        <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">Chunk Sizes</h3>
        <div className="h-48 flex items-center justify-center text-slate-600 text-sm">
          Build your project to see chunk breakdown
        </div>
      </div>
    );
  }

  const data = chunks.slice(0, 12).map(c => ({
    name: c.name.replace(/\.[a-f0-9]{8}/, '').replace(/\.js$/, ''),
    size: c.size,
    gzipped: c.gzippedSize,
    type: c.type,
  }));

  return (
    <div className="card p-6">
      <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">
        Chunk Sizes
        <span className="ml-2 text-slate-600 normal-case font-normal text-xs">top {data.length}</span>
      </h3>
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={data} margin={{ top: 4, right: 8, left: 8, bottom: 40 }}>
          <XAxis
            dataKey="name"
            tick={{ fill: '#64748b', fontSize: 11 }}
            angle={-35}
            textAnchor="end"
            interval={0}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            tickFormatter={formatBytes}
            tick={{ fill: '#64748b', fontSize: 11 }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="size" name="Raw" radius={[4, 4, 0, 0]} maxBarSize={40}>
            {data.map((entry, i) => (
              <Cell key={i} fill={CHUNK_COLORS[entry.type] ?? '#6366f1'} fillOpacity={0.85} />
            ))}
          </Bar>
          <Bar dataKey="gzipped" name="Gzipped" radius={[4, 4, 0, 0]} fill="#22d3ee" fillOpacity={0.5} maxBarSize={40} />
        </BarChart>
      </ResponsiveContainer>
      <div className="flex flex-wrap gap-3 mt-2">
        {Object.entries(CHUNK_COLORS).map(([type, color]) => (
          <div key={type} className="flex items-center gap-1.5 text-xs text-slate-500">
            <div className="w-2.5 h-2.5 rounded-sm" style={{ background: color }} />
            {type}
          </div>
        ))}
      </div>
    </div>
  );
}

export function DependencySizeChart({ dependencies }: DepChartProps) {
  const data = dependencies
    .filter(d => !d.isDevDependency && d.estimatedSize > 0)
    .slice(0, 15)
    .map(d => ({
      name: d.name,
      size: d.estimatedSize,
      gzipped: d.estimatedGzippedSize,
      category: d.category,
    }));

  const CATEGORY_COLORS: Record<string, string> = {
    framework: '#6366f1',
    ui: '#ec4899',
    utility: '#f59e0b',
    state: '#8b5cf6',
    date: '#06b6d4',
    http: '#22c55e',
    chart: '#f97316',
    dev: '#64748b',
    other: '#475569',
  };

  return (
    <div className="card p-6">
      <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">
        Largest Dependencies
        <span className="ml-2 text-slate-600 normal-case font-normal text-xs">(estimated sizes)</span>
      </h3>
      <ResponsiveContainer width="100%" height={320}>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 60, left: 8, bottom: 4 }}>
          <XAxis
            type="number"
            tickFormatter={formatBytes}
            tick={{ fill: '#64748b', fontSize: 11 }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            dataKey="name"
            type="category"
            width={120}
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="size" name="Est. Size" radius={[0, 4, 4, 0]} maxBarSize={22}>
            {data.map((entry, i) => (
              <Cell key={i} fill={CATEGORY_COLORS[entry.category] ?? '#6366f1'} fillOpacity={0.8} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

import { Treemap, ResponsiveContainer, Tooltip } from 'recharts';
import { TreemapNode } from '../../types';

const COLORS = [
  '#6366f1', '#8b5cf6', '#a855f7', '#ec4899', '#ef4444',
  '#f97316', '#f59e0b', '#22c55e', '#06b6d4', '#3b82f6',
  '#84cc16', '#14b8a6', '#f43f5e', '#e879f9', '#0ea5e9',
  '#fb923c', '#a3e635', '#34d399', '#38bdf8', '#c084fc',
];

function formatBytes(bytes: number): string {
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

interface ContentProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  name?: string;
  value?: number;
  depth?: number;
  index?: number;
  colors?: string[];
}

function CustomContent(props: ContentProps) {
  const { x = 0, y = 0, width = 0, height = 0, name = '', value = 0, depth = 0, index = 0 } = props;
  const color = COLORS[index % COLORS.length];
  const isDark = depth === 1;

  if (width < 10 || height < 10) return null;

  return (
    <g>
      <rect
        x={x + 1}
        y={y + 1}
        width={width - 2}
        height={height - 2}
        rx={4}
        ry={4}
        fill={isDark ? `${color}33` : `${color}22`}
        stroke={color}
        strokeWidth={isDark ? 2 : 1}
        strokeOpacity={0.6}
      />
      {width > 50 && height > 28 && (
        <>
          <text
            x={x + width / 2}
            y={y + height / 2 - (height > 50 ? 8 : 0)}
            textAnchor="middle"
            dominantBaseline="middle"
            fill={color}
            fontSize={Math.min(13, width / 6)}
            fontWeight={600}
            fontFamily="Inter, sans-serif"
          >
            {name.length > 16 ? `${name.slice(0, 15)}…` : name}
          </text>
          {height > 50 && (
            <text
              x={x + width / 2}
              y={y + height / 2 + 12}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#94a3b8"
              fontSize={Math.min(11, width / 8)}
              fontFamily="Inter, sans-serif"
            >
              {formatBytes(value)}
            </text>
          )}
        </>
      )}
    </g>
  );
}

function flattenForTreemap(nodes: TreemapNode[]): Array<{ name: string; size: number }> {
  const flat: Array<{ name: string; size: number }> = [];

  function walk(node: TreemapNode) {
    if (node.children) {
      node.children.forEach(walk);
    } else if (node.size && node.size > 0) {
      flat.push({ name: node.name, size: node.size });
    }
  }

  nodes.forEach(walk);
  return flat.sort((a, b) => b.size - a.size).slice(0, 30);
}

interface TooltipPayload {
  name?: string;
  value?: number;
}

function CustomTooltip({ active, payload }: { active?: boolean; payload?: TooltipPayload[] }) {
  if (!active || !payload?.[0]) return null;
  const { name, value } = payload[0];
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm shadow-xl">
      <p className="text-slate-200 font-semibold">{name}</p>
      <p className="text-slate-400">{formatBytes(value ?? 0)}</p>
    </div>
  );
}

export default function BundleTreemap({ data }: { data: TreemapNode[] }) {
  const flat = flattenForTreemap(data);

  if (flat.length === 0) {
    return (
      <div className="card p-6">
        <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">
          Bundle Treemap
        </h3>
        <div className="h-64 flex items-center justify-center text-slate-600 text-sm">
          No build artifacts found. Run a production build for detailed visualization.
        </div>
      </div>
    );
  }

  return (
    <div className="card p-6">
      <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">
        Bundle Treemap
        <span className="ml-2 text-slate-600 normal-case font-normal text-xs">(top {flat.length} modules)</span>
      </h3>
      <ResponsiveContainer width="100%" height={380}>
        <Treemap
          data={flat}
          dataKey="size"
          nameKey="name"
          content={<CustomContent />}
        >
          <Tooltip content={<CustomTooltip />} />
        </Treemap>
      </ResponsiveContainer>
    </div>
  );
}

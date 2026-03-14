import { motion } from 'framer-motion';
import { HealthBreakdown } from '../../types';

interface Props {
  score: number;
  breakdown: HealthBreakdown;
}

function ScoreArc({ score }: { score: number }) {
  const radius = 70;
  const circumference = Math.PI * radius;
  const offset = circumference * (1 - score / 100);

  const color =
    score >= 80 ? '#22c55e' : score >= 60 ? '#f97316' : score >= 40 ? '#f59e0b' : '#ef4444';

  const label =
    score >= 80 ? 'Excellent' : score >= 60 ? 'Good' : score >= 40 ? 'Needs Work' : 'Critical';

  return (
    <div className="relative flex flex-col items-center">
      <svg width="180" height="110" viewBox="0 0 180 110">
        <path
          d="M 20 100 A 70 70 0 0 1 160 100"
          fill="none"
          stroke="#1e293b"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <motion.path
          d="M 20 100 A 70 70 0 0 1 160 100"
          fill="none"
          stroke={color}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.2, ease: 'easeOut', delay: 0.3 }}
          style={{ filter: `drop-shadow(0 0 8px ${color}66)` }}
        />
      </svg>
      <div className="absolute bottom-0 text-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5 }}
          className="text-5xl font-extrabold"
          style={{ color }}
        >
          {score}
        </motion.div>
        <div className="text-xs text-slate-500 mt-0.5 font-medium uppercase tracking-widest">{label}</div>
      </div>
    </div>
  );
}

const BREAKDOWN_LABELS = [
  { key: 'bundleSize', label: 'Bundle Size', max: 25 },
  { key: 'duplicates', label: 'No Duplicates', max: 25 },
  { key: 'treeShaking', label: 'Tree Shaking', max: 25 },
  { key: 'codeSplitting', label: 'Code Splitting', max: 25 },
] as const;

export default function HealthScore({ score, breakdown }: Props) {
  return (
    <div className="card p-6">
      <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">
        Bundle Health Score
      </h3>

      <div className="flex flex-col items-center mb-6">
        <ScoreArc score={score} />
      </div>

      <div className="space-y-3">
        {BREAKDOWN_LABELS.map(({ key, label, max }) => {
          const val = breakdown[key];
          const pct = (val / max) * 100;
          const barColor = pct >= 80 ? 'bg-green-500' : pct >= 50 ? 'bg-orange-400' : 'bg-red-500';

          return (
            <div key={key}>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-400">{label}</span>
                <span className="text-slate-300 font-mono">
                  {val}<span className="text-slate-600">/{max}</span>
                </span>
              </div>
              <div className="h-1.5 bg-slate-700/80 rounded-full overflow-hidden">
                <motion.div
                  className={`h-full rounded-full ${barColor}`}
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.8, ease: 'easeOut', delay: 0.2 }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

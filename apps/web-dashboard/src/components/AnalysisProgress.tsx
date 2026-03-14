import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Zap, CheckCircle } from 'lucide-react';
import { subscribeToJob } from '../api/client';
import { AnalysisResult, ProgressEvent } from '../types';

const STAGES = [
  { key: 'detect', label: 'Detecting project type' },
  { key: 'deps', label: 'Analyzing dependencies' },
  { key: 'build', label: 'Running production build' },
  { key: 'bundle', label: 'Parsing bundle artifacts' },
  { key: 'ai', label: 'Generating AI suggestions' },
  { key: 'score', label: 'Calculating health score' },
  { key: 'done', label: 'Finalizing results' },
];

interface Props {
  jobId: string;
  onComplete: (result: AnalysisResult) => void;
  onError: (msg: string) => void;
}

export default function AnalysisProgress({ jobId, onComplete, onError }: Props) {
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState('Starting analysis…');
  const [currentStage, setCurrentStage] = useState('');

  useEffect(() => {
    const unsub = subscribeToJob(
      jobId,
      (event: ProgressEvent) => {
        setProgress(event.progress);
        setMessage(event.message);
        setCurrentStage(event.stage);
      },
      onComplete,
      onError,
    );
    return unsub;
  }, [jobId, onComplete, onError]);

  const completedStages = STAGES.filter((_, i) => (i / STAGES.length) * 100 < progress);

  return (
    <div className="max-w-lg mx-auto text-center">
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="mb-8"
      >
        <div className="relative w-24 h-24 mx-auto">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="42" fill="none" stroke="#1e293b" strokeWidth="8" />
            <motion.circle
              cx="50"
              cy="50"
              r="42"
              fill="none"
              stroke="url(#progressGrad)"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={`${2 * Math.PI * 42}`}
              strokeDashoffset={`${2 * Math.PI * 42 * (1 - progress / 100)}`}
              transition={{ duration: 0.5, ease: 'easeOut' }}
            />
            <defs>
              <linearGradient id="progressGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#6366f1" />
                <stop offset="100%" stopColor="#22d3ee" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            {progress === 100 ? (
              <CheckCircle className="w-8 h-8 text-green-400" />
            ) : (
              <span className="text-xl font-bold text-slate-100">{progress}%</span>
            )}
          </div>
        </div>
      </motion.div>

      <h2 className="text-xl font-bold text-slate-100 mb-2">Analyzing your bundle…</h2>
      <p className="text-slate-400 text-sm mb-8">{message}</p>

      <div className="space-y-2 text-left">
        {STAGES.map((stage) => {
          const isDone = completedStages.some(s => s.key === stage.key);
          const isCurrent = currentStage === stage.key;

          return (
            <motion.div
              key={stage.key}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: isDone || isCurrent ? 1 : 0.3, x: 0 }}
              className="flex items-center gap-3 py-2"
            >
              <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 transition-all ${
                isDone ? 'bg-green-500' : isCurrent ? 'bg-indigo-500 animate-pulse' : 'bg-slate-700'
              }`}>
                {isDone && <CheckCircle className="w-3.5 h-3.5 text-white" />}
                {isCurrent && <Zap className="w-3 h-3 text-white" />}
              </div>
              <span className={`text-sm ${isDone ? 'text-slate-300 line-through' : isCurrent ? 'text-slate-100 font-medium' : 'text-slate-600'}`}>
                {stage.label}
              </span>
            </motion.div>
          );
        })}
      </div>

      <div className="mt-8 h-1.5 bg-slate-800 rounded-full overflow-hidden">
        <motion.div
          className="h-full bg-gradient-to-r from-indigo-500 to-cyan-400 rounded-full"
          style={{ width: `${progress}%` }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
        />
      </div>
    </div>
  );
}

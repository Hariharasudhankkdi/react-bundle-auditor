import { useRef, useState, DragEvent, ChangeEvent } from 'react';
import { Upload, FolderOpen, Github, ArrowRight, AlertCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import clsx from 'clsx';
import { uploadProject, analyzeGitHub } from '../api/client';
import { useNavigate } from 'react-router-dom';

type Mode = 'upload' | 'github';

export default function UploadArea() {
  const [mode, setMode] = useState<Mode>('upload');
  const [isDragging, setIsDragging] = useState(false);
  const [githubUrl, setGithubUrl] = useState('');
  const [runBuild, setRunBuild] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  async function startAnalysis(jobId: string) {
    navigate(`/results/${jobId}`);
  }

  async function handleFile(file: File) {
    if (!file.name.endsWith('.zip')) {
      setError('Please upload a .zip file containing your React project.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const jobId = await uploadProject(file, runBuild);
      startAnalysis(jobId);
    } catch {
      setError('Upload failed. Make sure the server is running on port 4000.');
      setLoading(false);
    }
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }

  function onFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  }

  async function handleGitHub() {
    if (!githubUrl.includes('github.com')) {
      setError('Please enter a valid GitHub repository URL.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const jobId = await analyzeGitHub(githubUrl, runBuild);
      startAnalysis(jobId);
    } catch {
      setError('Failed to start analysis. Make sure the server is running on port 4000.');
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="flex gap-2 mb-6 bg-slate-800/50 p-1 rounded-xl border border-slate-700/50">
        {(['upload', 'github'] as Mode[]).map(m => (
          <button
            key={m}
            onClick={() => { setMode(m); setError(''); }}
            className={clsx(
              'flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
              mode === m
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                : 'text-slate-400 hover:text-slate-200',
            )}
          >
            {m === 'upload' ? <FolderOpen className="w-4 h-4" /> : <Github className="w-4 h-4" />}
            {m === 'upload' ? 'Upload ZIP' : 'GitHub URL'}
          </button>
        ))}
      </div>

      {mode === 'upload' ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className={clsx(
            'relative border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all duration-200',
            isDragging
              ? 'border-indigo-400 bg-indigo-500/10 scale-[1.01]'
              : 'border-slate-600 bg-slate-800/30 hover:border-slate-500 hover:bg-slate-800/50',
          )}
          onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".zip"
            className="hidden"
            onChange={onFileChange}
          />
          <div className={clsx(
            'mx-auto w-16 h-16 rounded-2xl flex items-center justify-center mb-4 transition-all',
            isDragging ? 'bg-indigo-500/20 scale-110' : 'bg-slate-700/50',
          )}>
            <Upload className={clsx('w-8 h-8', isDragging ? 'text-indigo-400' : 'text-slate-400')} />
          </div>
          <p className="text-lg font-semibold text-slate-200 mb-1">
            {isDragging ? 'Drop your project here' : 'Drop your React project ZIP'}
          </p>
          <p className="text-sm text-slate-500">or click to browse &nbsp;•&nbsp; Max 100MB</p>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-3"
        >
          <div className="relative">
            <Github className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
            <input
              type="url"
              value={githubUrl}
              onChange={e => setGithubUrl(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleGitHub()}
              placeholder="https://github.com/user/react-project"
              className="w-full bg-slate-800/60 border border-slate-700 rounded-xl pl-12 pr-4 py-4 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/50 transition-all"
            />
          </div>
        </motion.div>
      )}

      <div className="mt-4 flex items-center gap-3">
        <label className="flex items-center gap-2.5 cursor-pointer group">
          <div
            onClick={() => setRunBuild(b => !b)}
            className={clsx(
              'w-10 h-6 rounded-full transition-all duration-200 relative',
              runBuild ? 'bg-indigo-600' : 'bg-slate-700',
            )}
          >
            <div className={clsx(
              'absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-all duration-200',
              runBuild ? 'left-5' : 'left-1',
            )} />
          </div>
          <span className="text-sm text-slate-400 group-hover:text-slate-300">
            Run production build <span className="text-slate-600">(slower, more accurate)</span>
          </span>
        </label>
      </div>

      {error && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 flex items-start gap-3 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          {error}
        </motion.div>
      )}

      <button
        onClick={mode === 'upload' ? () => fileInputRef.current?.click() : handleGitHub}
        disabled={loading || (mode === 'github' && !githubUrl)}
        className="btn-primary w-full mt-6 flex items-center justify-center gap-2 py-3.5 text-base"
      >
        {loading ? (
          <span className="flex items-center gap-2">
            <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.4 0 0 5.4 0 12h4z" />
            </svg>
            Starting Analysis…
          </span>
        ) : (
          <>
            Analyze Bundle
            <ArrowRight className="w-4 h-4" />
          </>
        )}
      </button>
    </div>
  );
}

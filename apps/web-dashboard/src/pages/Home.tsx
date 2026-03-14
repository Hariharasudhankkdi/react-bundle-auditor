import { motion } from 'framer-motion';
import { Zap, BarChart2, Brain, FileDown, Terminal, Shield } from 'lucide-react';
import UploadArea from '../components/UploadArea';

const FEATURES = [
  {
    icon: <BarChart2 className="w-5 h-5 text-indigo-400" />,
    title: 'Interactive Treemap',
    desc: 'Visual breakdown of every byte in your bundle with drill-down analysis.',
  },
  {
    icon: <Brain className="w-5 h-5 text-purple-400" />,
    title: 'AI Optimization Engine',
    desc: 'Rule-based AI detects anti-patterns and suggests actionable fixes with estimated savings.',
  },
  {
    icon: <Zap className="w-5 h-5 text-cyan-400" />,
    title: 'Bundle Health Score',
    desc: 'Composite 0–100 score based on bundle size, tree-shaking, code splitting and duplicates.',
  },
  {
    icon: <FileDown className="w-5 h-5 text-green-400" />,
    title: 'Downloadable Reports',
    desc: 'Export full analysis as interactive HTML or machine-readable JSON.',
  },
  {
    icon: <Terminal className="w-5 h-5 text-amber-400" />,
    title: 'CLI Tool',
    desc: 'Run `react-bundle-audit ./my-project` directly from your terminal.',
  },
  {
    icon: <Shield className="w-5 h-5 text-red-400" />,
    title: 'Sandboxed Builds',
    desc: 'Optional production builds run in an isolated environment with memory and time limits.',
  },
];

const SUPPORTED = [
  { label: 'Create React App', color: 'text-blue-400' },
  { label: 'Vite', color: 'text-cyan-400' },
  { label: 'Next.js', color: 'text-slate-200' },
  { label: 'Custom Webpack', color: 'text-amber-400' },
];

export default function Home() {
  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
      <div className="text-center mb-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-semibold mb-6"
        >
          <Zap className="w-3 h-3" />
          AI-Powered Bundle Analysis
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-5xl sm:text-6xl font-extrabold tracking-tight mb-5"
        >
          Audit Your{' '}
          <span className="gradient-text">React Bundle</span>
          <br />
          <span className="text-slate-400 text-4xl sm:text-5xl font-bold">in seconds</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="text-lg text-slate-400 max-w-2xl mx-auto mb-4"
        >
          Upload your React project ZIP or paste a GitHub URL. Get instant bundle analysis,
          dependency insights, treemap visualization, and AI-powered optimization suggestions.
        </motion.p>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="flex items-center justify-center flex-wrap gap-3 mb-12"
        >
          {SUPPORTED.map(({ label, color }) => (
            <span key={label} className={`text-sm font-medium ${color} px-3 py-1 rounded-full bg-slate-800/50 border border-slate-700/50`}>
              {label}
            </span>
          ))}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="relative"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-cyan-500/10 rounded-3xl blur-3xl" />
          <div className="relative bg-slate-900/60 backdrop-blur border border-slate-700/50 rounded-3xl p-8 max-w-2xl mx-auto">
            <UploadArea />
          </div>
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="mt-24"
      >
        <h2 className="text-center text-2xl font-bold text-slate-200 mb-3">Everything you need to ship faster</h2>
        <p className="text-center text-slate-500 text-sm mb-10">Comprehensive analysis across all dimensions of bundle health</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 + i * 0.08 }}
              className="card p-5 hover:border-slate-600/70 transition-all duration-200 hover:-translate-y-0.5"
            >
              <div className="w-10 h-10 rounded-xl bg-slate-700/50 flex items-center justify-center mb-4">
                {f.icon}
              </div>
              <h3 className="font-semibold text-slate-100 mb-2">{f.title}</h3>
              <p className="text-sm text-slate-500 leading-relaxed">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1 }}
        className="mt-16 card p-6"
      >
        <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
          <Terminal className="w-4 h-4" /> CLI Usage
        </h3>
        <pre className="text-sm font-mono text-slate-300 overflow-x-auto leading-relaxed">
          <code>
{`# Install globally
npm install -g react-bundle-auditor

# Analyze a local project
react-bundle-audit ./my-react-app

# Analyze with build step
react-bundle-audit ./my-react-app --build

# Analyze a GitHub repo
react-bundle-audit --github https://github.com/user/repo

# Output JSON report
react-bundle-audit ./my-react-app --output report.json`}
          </code>
        </pre>
      </motion.div>
    </main>
  );
}

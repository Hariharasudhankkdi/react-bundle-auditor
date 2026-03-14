import { v4 as uuidv4 } from 'uuid';
import OpenAI from 'openai';
import { AISuggestion, BundleStats, DependencyInfo } from '../types';

type ImpactLevel = 'low' | 'medium' | 'high';

interface SuggestionRule {
  id: string;
  check: (deps: DependencyInfo[], stats: BundleStats) => boolean;
  generate: (deps: DependencyInfo[], stats: BundleStats) => Omit<AISuggestion, 'id'>;
}

const KB = 1024;
const MB = 1024 * KB;

const RULES: SuggestionRule[] = [
  {
    id: 'moment-to-dayjs',
    check: (deps) => deps.some(d => d.name === 'moment'),
    generate: () => ({
      title: 'Replace moment.js with Day.js',
      description:
        'moment.js is 290KB (minified) and no longer actively maintained. Day.js is a 2KB drop-in replacement with the same API.',
      impact: 'high',
      estimatedSavings: 288 * KB,
      category: 'dependency',
      packageName: 'moment',
      replacement: 'dayjs',
      codeExample: `// Before\nimport moment from 'moment';\nconst now = moment().format('YYYY-MM-DD');\n\n// After\nimport dayjs from 'dayjs';\nconst now = dayjs().format('YYYY-MM-DD');`,
    }),
  },
  {
    id: 'lodash-tree-shaking',
    check: (deps) => deps.some(d => d.name === 'lodash'),
    generate: () => ({
      title: 'Switch lodash to lodash-es for tree-shaking',
      description:
        'Full lodash import bundles the entire library (~71KB). Using lodash-es enables tree-shaking so only the functions you use are included.',
      impact: 'medium',
      estimatedSavings: 50 * KB,
      category: 'tree-shaking',
      packageName: 'lodash',
      replacement: 'lodash-es',
      codeExample: `// Before (bundles everything)\nimport _ from 'lodash';\nimport { debounce } from 'lodash';\n\n// After (tree-shakeable)\nimport { debounce } from 'lodash-es';\n// or individual imports\nimport debounce from 'lodash-es/debounce';`,
    }),
  },
  {
    id: 'react-icons-specific',
    check: (deps) => deps.some(d => d.name === 'react-icons'),
    generate: () => ({
      title: 'Import react-icons icons individually',
      description:
        'Importing all of react-icons bundles hundreds of icon sets. Import only the icon packs you need from their specific subpaths.',
      impact: 'high',
      estimatedSavings: 150 * KB,
      category: 'tree-shaking',
      packageName: 'react-icons',
      codeExample: `// Before (imports entire library)\nimport { FiHome, FiUser, FiSettings } from 'react-icons';\n\n// After (imports only Feather icons)\nimport { FiHome, FiUser, FiSettings } from 'react-icons/fi';`,
    }),
  },
  {
    id: 'mui-icons-specific',
    check: (deps) => deps.some(d => d.name === '@mui/icons-material' || d.name === '@material-ui/icons'),
    generate: () => ({
      title: 'Use path-based MUI icon imports',
      description:
        '@mui/icons-material contains 2000+ icons. Path-based imports prevent Webpack from bundling all of them.',
      impact: 'high',
      estimatedSavings: 500 * KB,
      category: 'tree-shaking',
      packageName: '@mui/icons-material',
      codeExample: `// Before (may pull in all 2000+ icons)\nimport { Home, Settings } from '@mui/icons-material';\n\n// After (only imports specific icons)\nimport HomeIcon from '@mui/icons-material/Home';\nimport SettingsIcon from '@mui/icons-material/Settings';`,
    }),
  },
  {
    id: 'no-code-splitting',
    check: (_, stats) => stats.chunks.filter(c => c.type !== 'css').length <= 2,
    generate: () => ({
      title: 'Add route-based code splitting with React.lazy',
      description:
        'Your app appears to have no code splitting. Wrapping route-level components in React.lazy reduces initial load time by deferring non-critical code.',
      impact: 'high',
      estimatedSavings: 200 * KB,
      category: 'code-splitting',
      codeExample: `// Before\nimport Dashboard from './pages/Dashboard';\nimport Settings from './pages/Settings';\n\n// After\nconst Dashboard = React.lazy(() => import('./pages/Dashboard'));\nconst Settings = React.lazy(() => import('./pages/Settings'));\n\n// Wrap routes in Suspense\n<Suspense fallback={<Spinner />}>\n  <Routes>\n    <Route path="/dashboard" element={<Dashboard />} />\n    <Route path="/settings" element={<Settings />} />\n  </Routes>\n</Suspense>`,
    }),
  },
  {
    id: 'large-bundle',
    check: (_, stats) => stats.totalSize > MB,
    generate: (_, stats) => ({
      title: 'Total bundle exceeds 1MB – consider aggressive splitting',
      description: `Your total bundle is ${(stats.totalSize / MB).toFixed(1)}MB. Aim for under 500KB initial JS. Use dynamic imports, remove unused packages, and consider a CDN for large assets.`,
      impact: 'high',
      estimatedSavings: Math.round(stats.totalSize * 0.3),
      category: 'general',
      codeExample: `// Dynamic import for heavy components\nconst HeavyChart = React.lazy(() => import('./components/HeavyChart'));\n\n// Prefetch on hover\nconst prefetchDashboard = () => import('./pages/Dashboard');\n<Link onMouseEnter={prefetchDashboard} to="/dashboard">Dashboard</Link>`,
    }),
  },
  {
    id: 'jquery-in-react',
    check: (deps) => deps.some(d => d.name === 'jquery'),
    generate: () => ({
      title: 'Remove jQuery – use native React patterns',
      description:
        'jQuery is unnecessary in React apps and adds ~30KB. React\'s ref system, fetch API, and querySelectorAll provide equivalent DOM manipulation capabilities.',
      impact: 'medium',
      estimatedSavings: 30 * KB,
      category: 'dependency',
      packageName: 'jquery',
      codeExample: `// Instead of jQuery DOM manipulation, use React refs\nconst inputRef = useRef<HTMLInputElement>(null);\nuseEffect(() => { inputRef.current?.focus(); }, []);\n\n// Instead of $.ajax, use fetch\nconst data = await fetch('/api/data').then(r => r.json());`,
    }),
  },
  {
    id: 'multiple-date-libs',
    check: (deps) => {
      const dateLibs = ['moment', 'date-fns', 'dayjs', 'luxon'];
      return deps.filter(d => dateLibs.includes(d.name)).length > 1;
    },
    generate: (deps) => {
      const dateLibs = ['moment', 'date-fns', 'dayjs', 'luxon'];
      const found = deps.filter(d => dateLibs.includes(d.name)).map(d => d.name);
      return {
        title: `Consolidate date libraries (found: ${found.join(', ')})`,
        description: `Multiple date libraries are installed. Pick one — preferably dayjs (2KB) or date-fns (tree-shakeable) — and remove the rest.`,
        impact: 'high',
        estimatedSavings: 200 * KB,
        category: 'dependency',
        codeExample: `// Pick one and uninstall the others:\nnpm uninstall ${found.filter(n => n !== 'dayjs').join(' ')}\n\n// dayjs is the smallest at ~2KB\nimport dayjs from 'dayjs';`,
      };
    },
  },
  {
    id: 'antd-full-import',
    check: (deps) => deps.some(d => d.name === 'antd'),
    generate: () => ({
      title: 'Enable Ant Design modular import',
      description:
        'Ant Design is ~900KB when fully imported. Use babel-plugin-import or the newer tree-shaking config to only bundle components you actually use.',
      impact: 'high',
      estimatedSavings: 600 * KB,
      category: 'tree-shaking',
      packageName: 'antd',
      codeExample: `// vite.config.ts – use vite-plugin-imp for antd\nimport vitePluginImp from 'vite-plugin-imp';\n\nplugins: [\n  vitePluginImp({\n    libList: [{ libName: 'antd', style: (name) => \`antd/es/\${name}/style\` }]\n  })\n]\n\n// Or use antd v5's tree-shakeable ESM exports directly`,
    }),
  },
  {
    id: 'crypto-js-native',
    check: (deps) => deps.some(d => d.name === 'crypto-js'),
    generate: () => ({
      title: 'Replace crypto-js with native Web Crypto API',
      description:
        'crypto-js adds ~40KB to your bundle. Modern browsers support the Web Crypto API natively with better performance and no bundle cost.',
      impact: 'medium',
      estimatedSavings: 40 * KB,
      category: 'dependency',
      packageName: 'crypto-js',
      codeExample: `// Before\nimport CryptoJS from 'crypto-js';\nconst hash = CryptoJS.SHA256('message').toString();\n\n// After – native Web Crypto API\nasync function sha256(message: string) {\n  const msgBuffer = new TextEncoder().encode(message);\n  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);\n  return Array.from(new Uint8Array(hashBuffer))\n    .map(b => b.toString(16).padStart(2, '0')).join('');\n}`,
    }),
  },
  {
    id: 'uuid-native',
    check: (deps) => deps.some(d => d.name === 'uuid'),
    generate: () => ({
      title: 'Use crypto.randomUUID() instead of uuid package',
      description:
        'The uuid package adds ~7KB. All modern browsers and Node.js 14.17+ support crypto.randomUUID() natively.',
      impact: 'low',
      estimatedSavings: 7 * KB,
      category: 'dependency',
      packageName: 'uuid',
      codeExample: `// Before\nimport { v4 as uuidv4 } from 'uuid';\nconst id = uuidv4();\n\n// After – zero bundle cost\nconst id = crypto.randomUUID();`,
    }),
  },
  {
    id: 'vendor-chunk-missing',
    check: (_, stats) => {
      const jsChunks = stats.chunks.filter(c => c.type !== 'css');
      return jsChunks.length > 0 && !jsChunks.some(c => c.type === 'vendor');
    },
    generate: () => ({
      title: 'Split vendor dependencies into a separate chunk',
      description:
        'Separating node_modules into a vendor chunk improves caching. Your vendors change less often than your app code, so users keep the vendor bundle cached across deploys.',
      impact: 'medium',
      estimatedSavings: 0,
      category: 'code-splitting',
      codeExample: `// vite.config.ts\nbuild: {\n  rollupOptions: {\n    output: {\n      manualChunks: {\n        vendor: ['react', 'react-dom', 'react-router-dom'],\n        charts: ['recharts'],\n        utils: ['lodash-es', 'date-fns'],\n      }\n    }\n  }\n}`,
    }),
  },
  {
    id: 'three-lazy',
    check: (deps) => deps.some(d => d.name === 'three'),
    generate: () => ({
      title: 'Lazy-load Three.js on pages that need 3D',
      description:
        'Three.js is ~600KB. Unless 3D is shown on the landing page, load it dynamically only when the 3D component mounts.',
      impact: 'medium',
      estimatedSavings: 500 * KB,
      category: 'code-splitting',
      packageName: 'three',
      codeExample: `const Scene3D = React.lazy(() => import('./components/Scene3D'));\n\n// Scene3D.tsx – Three.js is only loaded when this component renders\nimport * as THREE from 'three';`,
    }),
  },
  {
    id: 'no-bundle-found',
    check: (_, stats) => stats.chunks.length === 0,
    generate: () => ({
      title: 'No build artifacts found – run a production build for accurate analysis',
      description:
        'Analysis is based on package.json only. Run `npm run build` and re-upload for detailed bundle size data and more precise suggestions.',
      impact: 'low',
      estimatedSavings: 0,
      category: 'general',
    }),
  },
];

function runRuleBasedSuggestions(deps: DependencyInfo[], stats: BundleStats): AISuggestion[] {
  const suggestions: AISuggestion[] = [];

  for (const rule of RULES) {
    try {
      if (rule.check(deps, stats)) {
        suggestions.push({ id: uuidv4(), ...rule.generate(deps, stats) });
      }
    } catch {
      // skip failing rules
    }
  }

  suggestions.sort((a, b) => {
    const order: Record<ImpactLevel, number> = { high: 0, medium: 1, low: 2 };
    return order[a.impact] - order[b.impact];
  });

  return suggestions;
}

async function enrichWithOpenAI(
  ruleBased: AISuggestion[],
  deps: DependencyInfo[],
  stats: BundleStats,
  healthScore: number,
): Promise<AISuggestion[]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return ruleBased;

  try {
    const client = new OpenAI({ apiKey });

    const prodDeps = deps
      .filter(d => !d.isDevDependency)
      .slice(0, 25)
      .map(d => ({
        name: d.name,
        version: d.version,
        sizeKB: Math.round(d.estimatedSize / KB),
        category: d.category,
      }));

    const bundleSummary = {
      healthScore,
      totalSizeKB: Math.round(stats.totalSize / KB),
      jsSizeKB: Math.round(stats.jsSize / KB),
      cssSizeKB: Math.round(stats.cssSize / KB),
      chunkCount: stats.chunks.length,
      jsChunkCount: stats.chunks.filter(c => c.type !== 'css').length,
      largestChunks: stats.chunks
        .sort((a, b) => b.size - a.size)
        .slice(0, 5)
        .map(c => ({ name: c.name, sizeKB: Math.round(c.size / KB), type: c.type })),
    };

    const existingTitles = ruleBased.map(s => s.title).join('\n');

    const response = await client.chat.completions.create({
      model: 'gpt-4o',
      response_format: { type: 'json_object' },
      temperature: 0.3,
      max_tokens: 1800,
      messages: [
        {
          role: 'system',
          content:
            'You are a React performance engineer. Respond only with valid JSON matching the schema provided. Be specific, actionable, and concise.',
        },
        {
          role: 'user',
          content: `Analyze this React project bundle and provide additional optimization insights.

Bundle Summary:
${JSON.stringify(bundleSummary, null, 2)}

Production Dependencies (top 25 by size):
${JSON.stringify(prodDeps, null, 2)}

Rule-based suggestions already identified (do NOT repeat these):
${existingTitles}

Provide 3–5 ADDITIONAL insights that the rule-based engine missed. Focus on:
- Unusual or redundant dependency combinations specific to this stack
- Missing performance patterns (prefetching, caching headers, image optimization, etc.)
- Bundle architecture improvements tailored to the chunk structure
- Version-specific upgrade tips if the package is notably outdated

Respond with this exact JSON schema:
{
  "suggestions": [
    {
      "title": "string (max 65 chars)",
      "description": "string (2-3 specific, actionable sentences)",
      "impact": "high" | "medium" | "low",
      "estimatedSavings": number (bytes, 0 if not size-related),
      "category": "dependency" | "tree-shaking" | "code-splitting" | "general",
      "codeExample": "optional short code snippet"
    }
  ]
}`,
        },
      ],
    });

    const content = response.choices[0]?.message?.content ?? '';
    const parsed = JSON.parse(content) as { suggestions?: unknown[] };
    const rawSuggestions = Array.isArray(parsed.suggestions) ? parsed.suggestions : [];

    const aiSuggestions: AISuggestion[] = rawSuggestions
      .filter((s): s is Record<string, unknown> => typeof s === 'object' && s !== null)
      .map(s => ({
        id: uuidv4(),
        title: String(s.title ?? '').slice(0, 65),
        description: String(s.description ?? ''),
        impact: (['high', 'medium', 'low'].includes(String(s.impact)) ? s.impact : 'medium') as ImpactLevel,
        estimatedSavings: typeof s.estimatedSavings === 'number' ? s.estimatedSavings : 0,
        category: (s.category as AISuggestion['category']) ?? 'general',
        codeExample: s.codeExample ? String(s.codeExample) : undefined,
      }))
      .filter(s => s.title && !ruleBased.some(r => r.title.toLowerCase() === s.title.toLowerCase()));

    const combined = [...ruleBased, ...aiSuggestions].sort((a, b) => {
      const order: Record<ImpactLevel, number> = { high: 0, medium: 1, low: 2 };
      return order[a.impact] - order[b.impact];
    });

    console.log(`[OpenAI] Added ${aiSuggestions.length} AI suggestions on top of ${ruleBased.length} rule-based.`);
    return combined;
  } catch (err) {
    console.warn(
      '[OpenAI] Suggestion enrichment failed, falling back to rule-based:',
      err instanceof Error ? err.message : String(err),
    );
    return ruleBased;
  }
}

export async function generateSuggestions(
  deps: DependencyInfo[],
  stats: BundleStats,
  healthScore = 0,
): Promise<AISuggestion[]> {
  const ruleBased = runRuleBasedSuggestions(deps, stats);
  return enrichWithOpenAI(ruleBased, deps, stats, healthScore);
}

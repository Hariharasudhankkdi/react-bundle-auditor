import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs-extra';
import { Server as SocketServer } from 'socket.io';
import unzipper from 'unzipper';
import simpleGit from 'simple-git';
import { v4 as uuidv4 } from 'uuid';
import { AnalysisJob } from '../types';
import { analyzeProject } from '../services/analysis-engine';

const router = Router();

const UPLOAD_DIR = path.join(process.cwd(), 'uploads');
const TEMP_DIR = path.join(process.cwd(), 'temp');
fs.ensureDirSync(UPLOAD_DIR);
fs.ensureDirSync(TEMP_DIR);

const upload = multer({
  dest: UPLOAD_DIR,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
  fileFilter: (_, file, cb) => {
    if (file.mimetype === 'application/zip' || file.originalname.endsWith('.zip')) {
      cb(null, true);
    } else {
      cb(new Error('Only .zip files are allowed'));
    }
  },
});

const jobs = new Map<string, AnalysisJob>();
let io: SocketServer;

export function setSocketServer(socketServer: SocketServer) {
  io = socketServer;
}

export function getJob(id: string): AnalysisJob | undefined {
  return jobs.get(id);
}

function emitProgress(jobId: string, stage: string, progress: number, message: string) {
  if (io) {
    io.to(jobId).emit('progress', { jobId, stage, progress, message });
  }
}

async function runAnalysis(jobId: string, projectDir: string, runBuild: boolean) {
  const job = jobs.get(jobId);
  if (!job) return;

  try {
    job.status = 'running';
    const result = await analyzeProject(
      projectDir,
      (stage, pct, msg) => emitProgress(jobId, stage, pct, msg),
      runBuild,
    );
    job.status = 'complete';
    job.result = result;
    if (io) io.to(jobId).emit('complete', result);
  } catch (err) {
    job.status = 'error';
    job.error = err instanceof Error ? err.message : 'Unknown error';
    if (io) io.to(jobId).emit('error', { message: job.error });
  } finally {
    setTimeout(() => fs.remove(projectDir).catch(() => {}), 30 * 60 * 1000);
  }
}

router.post('/upload', upload.single('project'), async (req: Request, res: Response) => {
  if (!req.file) {
    res.status(400).json({ error: 'No file uploaded' });
    return;
  }

  const jobId = uuidv4();
  const extractDir = path.join(TEMP_DIR, jobId);
  await fs.ensureDir(extractDir);

  const job: AnalysisJob = {
    id: jobId,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  jobs.set(jobId, job);

  res.json({ jobId });

  try {
    await fs.createReadStream(req.file.path)
      .pipe(unzipper.Extract({ path: extractDir }))
      .promise();
    await fs.remove(req.file.path);

    const entries = await fs.readdir(extractDir);
    const projectDir =
      entries.length === 1 && (await fs.stat(path.join(extractDir, entries[0]))).isDirectory()
        ? path.join(extractDir, entries[0])
        : extractDir;

    const runBuild = req.body.runBuild === 'true';
    runAnalysis(jobId, projectDir, runBuild);
  } catch (err) {
    const job = jobs.get(jobId);
    if (job) {
      job.status = 'error';
      job.error = err instanceof Error ? err.message : 'Extraction failed';
      if (io) io.to(jobId).emit('error', { message: job.error });
    }
  }
});

router.post('/github', async (req: Request, res: Response) => {
  const { url, runBuild } = req.body as { url: string; runBuild?: boolean };

  if (!url || !url.includes('github.com')) {
    res.status(400).json({ error: 'Invalid GitHub URL' });
    return;
  }

  const jobId = uuidv4();
  const cloneDir = path.join(TEMP_DIR, jobId);

  const job: AnalysisJob = {
    id: jobId,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  jobs.set(jobId, job);

  res.json({ jobId });

  try {
    await fs.ensureDir(cloneDir);
    emitProgress(jobId, 'clone', 10, 'Cloning repository…');

    const git = simpleGit();
    await git.clone(url, cloneDir, ['--depth=1']);

    emitProgress(jobId, 'clone', 20, 'Repository cloned successfully');
    runAnalysis(jobId, cloneDir, !!runBuild);
  } catch (err) {
    const job = jobs.get(jobId);
    if (job) {
      job.status = 'error';
      job.error = err instanceof Error ? err.message : 'Clone failed';
      if (io) io.to(jobId).emit('error', { message: job.error });
    }
  }
});

router.get('/status/:jobId', (req: Request, res: Response) => {
  const job = jobs.get(req.params.jobId);
  if (!job) {
    res.status(404).json({ error: 'Job not found' });
    return;
  }
  res.json({ status: job.status, error: job.error });
});

router.get('/result/:jobId', (req: Request, res: Response) => {
  const job = jobs.get(req.params.jobId);
  if (!job) {
    res.status(404).json({ error: 'Job not found' });
    return;
  }
  if (job.status !== 'complete' || !job.result) {
    res.status(202).json({ status: job.status });
    return;
  }
  res.json(job.result);
});

export default router;

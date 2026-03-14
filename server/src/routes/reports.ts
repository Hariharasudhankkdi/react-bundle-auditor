import { Router, Request, Response } from 'express';
import { getJob } from './analyze';
import { generateHtmlReport, generateJsonReport } from '../services/report-generator';

const router = Router();

router.get('/:jobId/html', (req: Request, res: Response) => {
  const job = getJob(req.params.jobId);
  if (!job?.result) {
    res.status(404).json({ error: 'Analysis not found or not complete' });
    return;
  }
  const html = generateHtmlReport(job.result);
  res.setHeader('Content-Type', 'text/html');
  res.setHeader('Content-Disposition', `attachment; filename="bundle-report-${job.result.projectName}.html"`);
  res.send(html);
});

router.get('/:jobId/json', (req: Request, res: Response) => {
  const job = getJob(req.params.jobId);
  if (!job?.result) {
    res.status(404).json({ error: 'Analysis not found or not complete' });
    return;
  }
  const json = generateJsonReport(job.result);
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="bundle-analysis-${job.result.projectName}.json"`);
  res.send(json);
});

export default router;

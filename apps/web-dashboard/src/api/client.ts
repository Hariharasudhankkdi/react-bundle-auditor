import axios from 'axios';
import { io, Socket } from 'socket.io-client';
import { AnalysisResult, ProgressEvent } from '../types';

const BASE_URL = '/api';

const api = axios.create({ baseURL: BASE_URL });

export async function uploadProject(file: File, runBuild: boolean): Promise<string> {
  const form = new FormData();
  form.append('project', file);
  form.append('runBuild', String(runBuild));
  const { data } = await api.post<{ jobId: string }>('/analyze/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.jobId;
}

export async function analyzeGitHub(url: string, runBuild: boolean): Promise<string> {
  const { data } = await api.post<{ jobId: string }>('/analyze/github', { url, runBuild });
  return data.jobId;
}

export async function getAnalysisResult(jobId: string): Promise<AnalysisResult> {
  const { data } = await api.get<AnalysisResult>(`/analyze/result/${jobId}`);
  return data;
}

export function getReportUrl(jobId: string, format: 'html' | 'json'): string {
  return `${BASE_URL}/reports/${jobId}/${format}`;
}

let socket: Socket | null = null;

export function subscribeToJob(
  jobId: string,
  onProgress: (event: ProgressEvent) => void,
  onComplete: (result: AnalysisResult) => void,
  onError: (message: string) => void,
): () => void {
  if (!socket) {
    socket = io({ path: '/socket.io', transports: ['websocket', 'polling'] });
  }

  socket.emit('subscribe', jobId);
  socket.on('progress', onProgress);
  socket.on('complete', onComplete);
  socket.on('error', (data: { message: string }) => onError(data.message));

  return () => {
    socket?.off('progress', onProgress);
    socket?.off('complete', onComplete);
    socket?.off('error');
  };
}

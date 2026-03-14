import express from 'express';
import cors from 'cors';
import http from 'http';
import { Server as SocketServer } from 'socket.io';
import analyzeRouter, { setSocketServer } from './routes/analyze';
import reportsRouter from './routes/reports';

const PORT = process.env.PORT ?? 4000;

const app = express();
const server = http.createServer(app);

const ALLOWED_ORIGINS = (process.env.CORS_ORIGINS ?? 'http://localhost:5173,http://localhost:3000,http://localhost:5174')
  .split(',')
  .map(o => o.trim());

const io = new SocketServer(server, {
  cors: {
    origin: ALLOWED_ORIGINS,
    methods: ['GET', 'POST'],
  },
});

app.use(cors({ origin: ALLOWED_ORIGINS }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

setSocketServer(io);

io.on('connection', (socket) => {
  socket.on('subscribe', (jobId: string) => {
    socket.join(jobId);
  });
});

app.use('/api/analyze', analyzeRouter);
app.use('/api/reports', reportsRouter);

app.get('/api/health', (_, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

server.listen(PORT, () => {
  console.log(`\n⚡ React Bundle Auditor Server running on http://localhost:${PORT}\n`);
});

// Relay WebSocket and HTTP server

import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { verifyClerkToken } from './clerk';
import { SessionRunner } from './SessionRunner';
import { logger } from './logger';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const PORT = process.env.PORT || 8080;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'http://localhost:3000';

// HTTP server for health checks
const server = http.createServer((req, res) => {
  if (req.url === '/health' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  
  res.writeHead(404);
  res.end();
});

// WebSocket server
const wss = new WebSocketServer({ server, path: '/session' });

wss.on('connection', async (ws: WebSocket, req) => {
  const origin = req.headers.origin || '';
  
  // Validate origin
  if (origin !== ALLOWED_ORIGIN) {
    logger.warn('Rejected connection from invalid origin', { origin });
    ws.close(1008, 'Invalid origin');
    return;
  }

  // Extract token from query
  const url = new URL(req.url || '', `http://${req.headers.host}`);
  const token = url.searchParams.get('token');

  if (!token) {
    logger.warn('Connection missing auth token');
    ws.close(4401, 'Missing auth token');
    return;
  }

  // Verify Clerk token
  try {
    const { userId } = await verifyClerkToken(token);
    logger.info('WebSocket connection authenticated', { userId });

    // Create session runner
    const session = new SessionRunner(ws, userId);

    ws.on('message', (data) => {
      session.handleMessage(data);
    });

    ws.on('close', () => {
      logger.info('WebSocket connection closed', { userId });
      session.handleClose();
    });

    ws.on('error', (error) => {
      logger.error('WebSocket error', error, { userId });
      session.handleClose();
    });

  } catch (error) {
    logger.error('Token verification failed', error instanceof Error ? error.message : String(error));
    ws.close(4401, 'Invalid token');
  }
});

server.listen(PORT, () => {
  logger.info(`Relay server listening on port ${PORT}`);
});

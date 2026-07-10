import express from 'express';

// Application factory. Middleware and routers are layered on in later tickets
// (T-003 hardening, T-010+ feature routes). T-001 ships the health check only.
export function createApp() {
  const app = express();

  app.get('/api/v1/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  return app;
}

export default createApp;

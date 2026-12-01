import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import planetsRouter from './routes/planets.routes.js';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(helmet());
app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', uptime: process.uptime() });
});

app.use('/api/v1/planets', planetsRouter);

app.use((_req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

app.use((err, _req, res, _next) => {
  console.error('[API Error]:', err.message);
  res.status(502).json({
    error: 'Failed to retrieve ephemeris data from NASA JPL Horizons',
    details: process.env.NODE_ENV === 'development' ? err.message : undefined,
  });
});

app.listen(PORT, () => {
  console.log(`Solar System API running on http://localhost:${PORT}`);
});
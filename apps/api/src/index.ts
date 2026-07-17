import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { z } from 'zod';
import { prisma, recommendationQueue } from './shared.js';
import { schools } from './schools.js';

const app = new Hono();

app.use(
  '/api/*',
  cors({
    origin: process.env.WEB_ORIGIN ?? 'http://localhost:3000'
  })
);

const inputSchema = z.object({
  studentName: z.string().min(2),
  score: z.number().min(0).max(100),
  preferredMajor: z.string().min(2),
  preferredLocation: z.string().min(2),
  schoolType: z.enum(['SMA', 'SMK']),
  notes: z.string().optional()
});

app.get('/', (c) => {
  return c.json({
    name: 'School AI Recommender API',
    status: 'ok'
  });
});

app.get('/health', async (c) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    return c.json({
      status: 'ok',
      service: 'School AI Recommender API',
      database: 'connected',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Health check gagal:', error);

    return c.json(
      {
        status: 'error',
        service: 'School AI Recommender API',
        database: 'disconnected',
        timestamp: new Date().toISOString()
      },
      503
    );
  }
});

app.get('/api/schools', (c) => {
  return c.json({
    success: true,
    data: schools
  });
});

app.get('/api/recommendations', async (c) => {
  const data = await prisma.recommendation.findMany({
    orderBy: {
      createdAt: 'desc'
    }
  });

  return c.json({
    success: true,
    data
  });
});

app.get('/api/recommendations/:id', async (c) => {
  const data = await prisma.recommendation.findUnique({
    where: {
      id: c.req.param('id')
    }
  });

  if (!data) {
    return c.json(
      {
        success: false,
        message: 'Data tidak ditemukan'
      },
      404
    );
  }

  return c.json({
    success: true,
    data
  });
});

app.post('/api/recommendations', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = inputSchema.safeParse(body);

  if (!parsed.success) {
    return c.json(
      {
        success: false,
        errors: parsed.error.flatten()
      },
      400
    );
  }

  const record = await prisma.recommendation.create({
    data: parsed.data
  });

  await recommendationQueue.add('generate-recommendation', {
    recommendationId: record.id
  });

  return c.json(
    {
      success: true,
      message: 'Input diterima. Job rekomendasi sekolah masuk queue.',
      data: {
        id: record.id,
        status: record.status
      }
    },
    202
  );
});

const port = Number(process.env.API_PORT ?? 3001);

serve(
  {
    fetch: app.fetch,
    port
  },
  () => {
    console.log(`API berjalan di http://localhost:${port}`);
    console.log(`Health check: http://localhost:${port}/health`);
  }
);
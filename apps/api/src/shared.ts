import { PrismaClient } from '@prisma/client';
import IORedis from 'ioredis';
import { Queue } from 'bullmq';

export const prisma = new PrismaClient();
export const redisConnection = new IORedis({
  host: process.env.REDIS_HOST ?? 'localhost',
  port: Number(process.env.REDIS_PORT ?? 16379),
  maxRetriesPerRequest: null
});
export const recommendationQueue = new Queue('school-recommendations', { connection: redisConnection });

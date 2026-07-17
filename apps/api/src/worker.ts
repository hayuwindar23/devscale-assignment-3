import { Worker } from 'bullmq';
import OpenAI from 'openai';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { prisma, redisConnection } from './shared.js';
import { schools } from './schools.js';

function dummyRecommendation(input: { score: number; schoolType: string; preferredLocation: string; preferredMajor: string; studentName: string }) {
  const ranked = schools
    .filter((school) => school.type === input.schoolType)
    .map((school) => ({
      ...school,
      fitScore: Math.max(0, 100 - Math.abs(input.score - school.minimumScore) * 3
        + (school.location.toLowerCase().includes(input.preferredLocation.toLowerCase()) ? 10 : 0)
        + (school.majors.some((major) => major.toLowerCase().includes(input.preferredMajor.toLowerCase())) ? 10 : 0))
    }))
    .sort((a, b) => b.fitScore - a.fitScore)
    .slice(0, 3);
  return {
    profileAnalysis: `${input.studentName} memiliki nilai ${input.score} dan minat ${input.preferredMajor}.`,
    recommendations: ranked,
    evaluation: 'Hasil dibuat dengan mode dummy berbasis skor, lokasi, jenis sekolah, dan jurusan.'
  };
}

async function generateResult(input: any) {
  if (!process.env.OPENAI_API_KEY) return dummyRecommendation(input);
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const response = await client.chat.completions.create({
    model: process.env.OPENAI_MODEL ?? 'gpt-4o-mini',
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: 'Anda adalah konselor pendidikan DI Yogyakarta. Kembalikan JSON dengan profileAnalysis, recommendations, dan evaluation.' },
      { role: 'user', content: JSON.stringify({ student: input, schoolCatalog: schools }) }
    ]
  });
  return JSON.parse(response.choices[0]?.message.content ?? '{}');
}

new Worker('school-recommendations', async (job) => {
  const id = job.data.recommendationId as string;
  const record = await prisma.recommendation.update({ where: { id }, data: { status: 'PROCESSING' } });
  try {
    const result = await generateResult(record);
    await prisma.recommendation.update({ where: { id }, data: { status: 'COMPLETED', result } });
    const outputDir = resolve(process.cwd(), 'outputs');
    await mkdir(outputDir, { recursive: true });
    await writeFile(resolve(outputDir, `${id}.md`), `# Rekomendasi Sekolah - ${record.studentName}\n\n\`\`\`json\n${JSON.stringify(result, null, 2)}\n\`\`\`\n`);
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await prisma.recommendation.update({ where: { id }, data: { status: 'FAILED', errorMessage: message } });
    throw error;
  }
}, { connection: redisConnection });

console.log('Worker rekomendasi aktif.');

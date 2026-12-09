import { neon } from '@neondatabase/serverless';

if (!process.env.DATABASE_URL) {
  throw new Error('Липсва DATABASE_URL в .env.local');
}

// HTTP драйвер – всяка заявка е отделен HTTP request, без пул от връзки
export const sql = neon(process.env.DATABASE_URL);
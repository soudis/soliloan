import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

function connectionCandidates() {
  const candidates = new Set<string>();

  if (process.env.EXPORT_DATABASE_URL) candidates.add(process.env.EXPORT_DATABASE_URL);
  if (process.env.DATABASE_URL) candidates.add(process.env.DATABASE_URL);

  if (process.env.POSTGRES_USER && process.env.POSTGRES_PASSWORD && process.env.POSTGRES_DB) {
    const localhostUrl = `postgresql://${encodeURIComponent(process.env.POSTGRES_USER)}:${encodeURIComponent(process.env.POSTGRES_PASSWORD)}@localhost:5432/${encodeURIComponent(process.env.POSTGRES_DB)}`;
    candidates.add(localhostUrl);
  }

  return [...candidates];
}

export async function connectPrisma() {
  const candidates = connectionCandidates();
  if (candidates.length === 0) {
    throw new Error('DATABASE_URL is not set');
  }

  let lastError: unknown;
  for (const connectionString of candidates) {
    const prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString }),
    });
    try {
      await prisma.$queryRawUnsafe('SELECT 1');
      return prisma;
    } catch (error) {
      lastError = error;
      await prisma.$disconnect();
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Could not connect to the database');
}

export async function requireAdminUser(prisma: PrismaClient) {
  const email = process.env.SOLILOAN_ADMIN_EMAIL;
  if (!email) throw new Error('SOLILOAN_ADMIN_EMAIL is not set');

  const admin = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (!admin) throw new Error(`No user found for SOLILOAN_ADMIN_EMAIL (${email})`);
  return admin;
}

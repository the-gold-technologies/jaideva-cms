import { PrismaClient } from '@prisma/client';

declare global {
  var prismaInstance: PrismaClient | undefined;
}

// Single shared client. All data comes from the database only: if it is unreachable,
// queries throw and the API routes return an error. There is no mock/fallback data.
export const prisma = global.prismaInstance || new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
  global.prismaInstance = prisma;
}

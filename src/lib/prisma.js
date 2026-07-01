import { PrismaClient } from '@prisma/client';

let prisma;

if (process.env.NODE_ENV === 'production') {
  prisma = new PrismaClient();
} else {
  if (!global.prisma) {
    global.prisma = new PrismaClient();
  }
  prisma = global.prisma;
}

export default prisma;

// A quick check to see if database is ready to use
export async function testDbConnection() {
  try {
    await prisma.$connect();
    return true;
  } catch (error) {
    console.warn('Database connection failed. Falling back to local/in-memory storage mode. Details:', error.message);
    return false;
  }
}

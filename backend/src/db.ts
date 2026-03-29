import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

// Load environment variables (does not override already-set process.env values)
dotenv.config();

export const prisma = new PrismaClient();


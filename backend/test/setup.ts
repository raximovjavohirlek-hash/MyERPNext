import { beforeAll, afterAll } from 'vitest';
import dotenv from 'dotenv';
import { execSync } from 'child_process';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import path from 'path';

function withSchemaUrl(baseUrl: string, schema: string): string {
    const url = new URL(baseUrl);
    url.searchParams.set('schema', schema);
    return url.toString();
}

function withoutSearch(urlStr: string): string {
    const url = new URL(urlStr);
    url.search = '';
    return url.toString();
}

function run(cmd: string, cwd: string) {
    execSync(cmd, {
        cwd,
        env: process.env,
        stdio: 'pipe',
    });
}

const backendDir = process.cwd();

// Load backend .env (does not override)
dotenv.config({ path: path.join(backendDir, '.env') });

const baseDatabaseUrl = process.env.DATABASE_URL;
if (!baseDatabaseUrl) {
    throw new Error('DATABASE_URL is required for tests');
}

const testSchema = `nextpos_test_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = withSchemaUrl(baseDatabaseUrl, testSchema);
process.env.GEMINI_API_KEY = '';

beforeAll(async () => {
    // Ensure schema exists
    const psqlConn = withoutSearch(process.env.DATABASE_URL as string);
    run(`psql "${psqlConn}" -c "CREATE SCHEMA IF NOT EXISTS \\"${testSchema}\\";"`, backendDir);

    // Push Prisma schema into the dedicated test schema
    run('npx prisma db push --skip-generate', backendDir);

    const { prisma } = await import('../src/db');

    const branchId = '00000000-0000-0000-0000-000000000000';

    await prisma.branch.create({
        data: {
            id: branchId,
            code: 'BRANCH-001',
            name: 'Test Branch',
            address: 'Test Address',
            contact_info: '+998901234567',
        },
    });

    const adminPassword = 'admin123';
    const cashierPassword = 'cashier123';

    await prisma.user.create({
        data: {
            name: 'Super Admin',
            username: 'admin',
            password_hash: await bcrypt.hash(adminPassword, 10),
            role: 'ADMIN',
            branch_id: branchId,
            is_active: true,
        },
    });

    await prisma.user.create({
        data: {
            name: 'Cashier',
            username: 'cashier',
            password_hash: await bcrypt.hash(cashierPassword, 10),
            role: 'CASHIER',
            branch_id: branchId,
            is_active: true,
        },
    });

    const product = await prisma.product.create({
        data: {
            name: 'Test Product',
            sku: 'SKU-TEST-1',
            barcode: '1234567890123',
            cost_price: 1000,
            selling_price: 2000,
        },
    });

    await prisma.inventory.create({
        data: {
            product_id: product.id,
            branch_id: branchId,
            quantity: 10,
        },
    });
});

afterAll(async () => {
    const { prisma } = await import('../src/db');
    await prisma.$disconnect().catch(() => null);

    const psqlConn = withoutSearch(process.env.DATABASE_URL as string);
    // Drop schema to keep local DB clean
    run(`psql "${psqlConn}" -c "DROP SCHEMA IF EXISTS \\"${testSchema}\\" CASCADE;"`, backendDir);
});


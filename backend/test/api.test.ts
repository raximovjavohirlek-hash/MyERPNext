import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/db';

const TEST_BRANCH_ID = '00000000-0000-0000-0000-000000000000';
const TEST_BRANCH_CODE = 'BRANCH-001';

async function loginAndGetToken(username: string, password: string): Promise<string> {
    const app = createApp();
    const res = await request(app)
        .post('/api/auth/login')
        .send({ username, password });
    expect(res.status).toBe(200);
    expect(res.body?.status).toBe('success');
    expect(typeof res.body?.data?.token).toBe('string');
    return res.body.data.token as string;
}

async function loginAsAdmin(): Promise<string> {
    return loginAndGetToken('admin', 'admin123');
}

async function loginAsCashier(): Promise<string> {
    return loginAndGetToken('cashier', 'cashier123');
}

describe('NextPOS backend API', () => {
    it('GET /api/health returns success', async () => {
        const app = createApp();
        const res = await request(app).get('/api/health');
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(typeof res.body.timestamp).toBe('string');
        expect(typeof res.headers['x-request-id']).toBe('string');
    });

    it('POST /api/auth/login validates required fields', async () => {
        const app = createApp();
        const res = await request(app).post('/api/auth/login').send({ username: '', password: '' });
        expect(res.status).toBe(400);
        expect(res.body.status).toBe('error');
        expect(typeof res.body.message).toBe('string');
    });

    it('POST /api/auth/login rejects wrong password', async () => {
        const app = createApp();
        const res = await request(app)
            .post('/api/auth/login')
            .send({ username: 'admin', password: 'wrong' });
        expect(res.status).toBe(401);
        expect(res.body.status).toBe('error');
    });

    it('GET /api/auth/me returns the current user for valid token', async () => {
        const token = await loginAsAdmin();
        const app = createApp();
        const res = await request(app)
            .get('/api/auth/me')
            .set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.data?.username).toBe('admin');
        expect(res.body.data?.role).toBe('ADMIN');
    });

    it('POST /api/auth/session/pause + resume toggles shift state and validates password', async () => {
        const app = createApp();
        const cashier = await prisma.user.findUnique({ where: { username: 'cashier' } });
        expect(cashier).toBeTruthy();

        const shift = await prisma.shift.create({
            data: {
                cashier_id: cashier!.id,
                status: 'OPEN',
                initial_cash: 0,
            },
        });

        const token = await loginAsCashier();

        const pause = await request(app)
            .post('/api/auth/session/pause')
            .set('Authorization', `Bearer ${token}`)
            .send({});
        expect(pause.status).toBe(200);
        expect(pause.body.status).toBe('success');
        expect(pause.body.paused).toBe(true);

        const paused = await prisma.shift.findUnique({ where: { id: shift.id } });
        expect(paused?.status).toBe('PAUSED');

        const badResume = await request(app)
            .post('/api/auth/session/resume')
            .set('Authorization', `Bearer ${token}`)
            .send({ password: 'wrong' });
        expect(badResume.status).toBe(401);
        expect(badResume.body.status).toBe('error');

        const okResume = await request(app)
            .post('/api/auth/session/resume')
            .set('Authorization', `Bearer ${token}`)
            .send({ password: 'cashier123' });
        expect(okResume.status).toBe(200);
        expect(okResume.body.status).toBe('success');
        expect(okResume.body.resumed).toBe(true);

        const reopened = await prisma.shift.findUnique({ where: { id: shift.id } });
        expect(reopened?.status).toBe('OPEN');
    });

    it('GET /api/products requires authentication', async () => {
        const app = createApp();
        const res = await request(app).get('/api/products');
        expect(res.status).toBe(401);
        expect(res.body.status).toBe('error');
    });

    it('GET /api/products returns products for logged-in user', async () => {
        const token = await loginAsAdmin();
        const app = createApp();
        const res = await request(app)
            .get('/api/products')
            .set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(Array.isArray(res.body.data)).toBe(true);
        expect(res.body.data.length).toBeGreaterThan(0);
    });

    it('GET /api/products?branch_id=BRANCH-001 accepts branch code and returns inventories with branch_id code', async () => {
        const token = await loginAsAdmin();
        const app = createApp();

        const res = await request(app)
            .get('/api/products?branch_id=BRANCH-001')
            .set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(Array.isArray(res.body.data)).toBe(true);
        const first = res.body.data[0];
        expect(first).toBeTruthy();
        if (Array.isArray(first.inventories) && first.inventories.length > 0) {
            expect(first.inventories[0].branch_id).toBe('BRANCH-001');
        }
    });

    it('POST /api/products enforces role permissions (cashier forbidden, manager allowed)', async () => {
        const app = createApp();
        const adminToken = await loginAsAdmin();

        const managerUsername = `manager_${Date.now()}`;
        const managerPassword = 'manager123';
        const createManager = await request(app)
            .post('/api/users')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                name: 'Manager',
                username: managerUsername,
                password: managerPassword,
                role: 'MANAGER',
                branch_id: TEST_BRANCH_CODE,
            });
        expect(createManager.status).toBe(201);

        const managerToken = await loginAndGetToken(managerUsername, managerPassword);

        const cashierToken = await loginAsCashier();
        const cashierRes = await request(app)
            .post('/api/products')
            .set('Authorization', `Bearer ${cashierToken}`)
            .send({ name: 'Forbidden Product', sku: 'SKU-FORBIDDEN', selling_price: 10 });
        expect(cashierRes.status).toBe(403);

        const sku = `SKU-MANAGER-${Date.now()}`;
        const good = await request(app)
            .post('/api/products')
            .set('Authorization', `Bearer ${managerToken}`)
            .send({
                name: 'Manager Product',
                sku,
                selling_price: 123,
                cost_price: 50,
            });
        expect(good.status).toBe(201);
        expect(good.body.status).toBe('success');
        const productId = good.body.data?.id as string;
        expect(typeof productId).toBe('string');

        const upd = await request(app)
            .put(`/api/products/${productId}`)
            .set('Authorization', `Bearer ${managerToken}`)
            .send({ name: 'Manager Product Updated', selling_price: 150 });
        expect(upd.status).toBe(200);
        expect(upd.body.status).toBe('success');
        expect(upd.body.data?.selling_price).toBe(150);

        const del = await request(app)
            .delete(`/api/products/${productId}`)
            .set('Authorization', `Bearer ${managerToken}`);
        expect(del.status).toBe(200);
        expect(del.body.status).toBe('success');
    });

    it('POST /api/orders rejects invalid item quantities', async () => {
        const token = await loginAsAdmin();
        const app = createApp();

        const res = await request(app)
            .post('/api/orders')
            .set('Authorization', `Bearer ${token}`)
            .send({
                branch_id: 'BRANCH-001',
                items: [{ product_id: 'x', quantity: -1, price: 100 }],
                payment_method: 'CASH',
                transactions: [{ amount: 100, payment_type: 'CASH' }],
                discount: 0,
                tax: 0,
            });

        expect(res.status).toBe(400);
        expect(res.body.status).toBe('error');
    });

    it('POST /api/orders creates order and decrements inventory (CASH)', async () => {
        const token = await loginAsAdmin();
        const app = createApp();

        const product = await prisma.product.findFirst({ where: { sku: 'SKU-TEST-1' } });
        expect(product).toBeTruthy();

        const before = await prisma.inventory.findUnique({
            where: {
                product_id_branch_id: {
                    product_id: product!.id,
                    branch_id: TEST_BRANCH_ID,
                },
            },
        });
        expect(before).toBeTruthy();

        const res = await request(app)
            .post('/api/orders')
            .set('Authorization', `Bearer ${token}`)
            .send({
                branch_id: 'BRANCH-001',
                items: [{ product_id: product!.id, quantity: 2, price: 2000 }],
                payment_method: 'CASH',
                transactions: [{ amount: 4000, payment_type: 'CASH' }],
                discount: 0,
                tax: 190.48, // inclusive tax (5%) example; backend accepts but doesn't add to total
            });

        expect(res.status).toBe(201);
        expect(res.body.status).toBe('success');
        expect(res.body.data?.order_number).toMatch(/^ORD-/);
        expect(res.body.data?.branch_id).toBe('BRANCH-001');

        const after = await prisma.inventory.findUnique({
            where: {
                product_id_branch_id: {
                    product_id: product!.id,
                    branch_id: TEST_BRANCH_ID,
                },
            },
        });
        expect(after).toBeTruthy();
        expect(after!.quantity).toBe(before!.quantity - 2);
    });

    it('POST /api/orders accepts frontend SPLIT payment_method and stores as MIXED', async () => {
        const token = await loginAsAdmin();
        const app = createApp();

        const product = await prisma.product.findFirst({ where: { sku: 'SKU-TEST-1' } });
        expect(product).toBeTruthy();

        const res = await request(app)
            .post('/api/orders')
            .set('Authorization', `Bearer ${token}`)
            .send({
                branch_id: 'BRANCH-001',
                items: [{ product_id: product!.id, quantity: 1, price: 2000 }],
                payment_method: 'SPLIT',
                transactions: [{ amount: 2000, payment_type: 'MIXED' }],
                discount: 0,
                tax: 95.24,
            });

        expect(res.status).toBe(201);
        expect(res.body.status).toBe('success');
        expect(res.body.data?.payment_method).toBe('MIXED');
        expect(res.body.data?.branch_id).toBe('BRANCH-001');
    });

    it('POST /api/orders is race-safe: concurrent purchases cannot oversell inventory', async () => {
        const token = await loginAsAdmin();
        const app = createApp();

        const branchId = TEST_BRANCH_ID;
        const branchCode = TEST_BRANCH_CODE;
        const product = await prisma.product.create({
            data: {
                name: 'Race Product',
                sku: `SKU-RACE-${Date.now()}`,
                cost_price: 0,
                selling_price: 100,
            },
        });

        await prisma.inventory.create({
            data: {
                product_id: product.id,
                branch_id: branchId,
                quantity: 1,
            },
        });

        const payload = {
            branch_id: branchCode,
            items: [{ product_id: product.id, quantity: 1, price: 100 }],
            payment_method: 'CASH',
            transactions: [{ amount: 100, payment_type: 'CASH' }],
            discount: 0,
            tax: 0,
        };

        const [r1, r2] = await Promise.all([
            request(app).post('/api/orders').set('Authorization', `Bearer ${token}`).send(payload),
            request(app).post('/api/orders').set('Authorization', `Bearer ${token}`).send(payload),
        ]);

        const statuses = [r1.status, r2.status].sort();
        expect(statuses).toEqual([201, 409]);

        const inv = await prisma.inventory.findUnique({
            where: {
                product_id_branch_id: {
                    product_id: product.id,
                    branch_id: branchId,
                },
            },
        });
        expect(inv?.quantity).toBe(0);
    });

    it('GET /api/orders applies branch access control for non-admin users', async () => {
        const app = createApp();
        const adminToken = await loginAsAdmin();

        // Create a second branch (auto-creates inventories)
        const b2 = await request(app)
            .post('/api/branches')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ name: `Branch-${Date.now()}` });
        expect(b2.status).toBe(201);
        const branch2Code = b2.body.data?.code as string;
        const branch2Id = b2.body.data?.id as string;
        expect(typeof branch2Code).toBe('string');
        expect(typeof branch2Id).toBe('string');

        const product = await prisma.product.findFirst({ where: { sku: 'SKU-TEST-1' } });
        expect(product).toBeTruthy();

        // Seed some stock on branch2 for this product
        await prisma.inventory.update({
            where: { product_id_branch_id: { product_id: product!.id, branch_id: branch2Id } },
            data: { quantity: 2 },
        });

        const orderRes = await request(app)
            .post('/api/orders')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                branch_id: branch2Code,
                items: [{ product_id: product!.id, quantity: 1, price: 2000 }],
                payment_method: 'CASH',
                transactions: [{ amount: 2000, payment_type: 'CASH' }],
                discount: 0,
                tax: 0,
            });
        expect(orderRes.status).toBe(201);
        const orderId = orderRes.body.data?.id as string;
        expect(typeof orderId).toBe('string');

        const cashierToken = await loginAsCashier();

        const list = await request(app)
            .get('/api/orders')
            .set('Authorization', `Bearer ${cashierToken}`);
        expect(list.status).toBe(200);
        expect(list.body.status).toBe('success');
        const ids = (list.body.data as any[]).map((o) => o.id);
        expect(ids).not.toContain(orderId);

        const forbidden = await request(app)
            .get(`/api/orders/${orderId}`)
            .set('Authorization', `Bearer ${cashierToken}`);
        expect(forbidden.status).toBe(403);
        expect(forbidden.body.status).toBe('error');

        const adminGet = await request(app)
            .get(`/api/orders/${orderId}`)
            .set('Authorization', `Bearer ${adminToken}`);
        expect(adminGet.status).toBe(200);
        expect(adminGet.body.status).toBe('success');
    });

    it('POST /api/users validates username format and creates a staff user', async () => {
        const token = await loginAsAdmin();
        const app = createApp();

        const bad = await request(app)
            .post('/api/users')
            .set('Authorization', `Bearer ${token}`)
            .send({
                name: 'John Doe',
                username: 'John Doe', // invalid (spaces + uppercase)
                password: 'password123',
                role: 'CASHIER',
                branch_id: 'BRANCH-001',
            });
        expect(bad.status).toBe(400);
        expect(bad.body.status).toBe('error');

        const good = await request(app)
            .post('/api/users')
            .set('Authorization', `Bearer ${token}`)
            .send({
                name: 'John Doe',
                username: 'john_doe',
                password: 'password123',
                role: 'CASHIER',
                branch_id: 'BRANCH-001',
            });
        expect(good.status).toBe(201);
        expect(good.body.status).toBe('success');
        expect(good.body.data?.username).toBe('john_doe');
    });

    it('PUT /api/users/:id updates user fields and DELETE removes user (admin)', async () => {
        const token = await loginAsAdmin();
        const app = createApp();

        const created = await request(app)
            .post('/api/users')
            .set('Authorization', `Bearer ${token}`)
            .send({
                name: 'Temp User',
                username: `temp_${Date.now()}`,
                password: 'password123',
                role: 'CASHIER',
                branch_id: TEST_BRANCH_CODE,
            });
        expect(created.status).toBe(201);
        const userId = created.body.data?.id as string;
        expect(typeof userId).toBe('string');

        const upd = await request(app)
            .put(`/api/users/${userId}`)
            .set('Authorization', `Bearer ${token}`)
            .send({ name: 'Temp User Updated', is_active: false });
        expect(upd.status).toBe(200);
        expect(upd.body.status).toBe('success');
        expect(upd.body.data?.is_active).toBe(false);

        const del = await request(app)
            .delete(`/api/users/${userId}`)
            .set('Authorization', `Bearer ${token}`);
        expect(del.status).toBe(200);
        expect(del.body.status).toBe('success');
    });

    it('POST /api/customers validates phone and creates customer', async () => {
        const token = await loginAsAdmin();
        const app = createApp();

        const bad = await request(app)
            .post('/api/customers')
            .set('Authorization', `Bearer ${token}`)
            .send({ name: 'Customer', phone: 'abc' });
        expect(bad.status).toBe(400);
        expect(bad.body.status).toBe('error');

        const good = await request(app)
            .post('/api/customers')
            .set('Authorization', `Bearer ${token}`)
            .send({ name: 'Customer', phone: '+998901112233' });
        expect(good.status).toBe(201);
        expect(good.body.status).toBe('success');
        expect(good.body.data?.phone).toBe('+998901112233');
    });

    it('GET /api/customers supports search and PUT updates customer', async () => {
        const token = await loginAsAdmin();
        const app = createApp();

        const created = await request(app)
            .post('/api/customers')
            .set('Authorization', `Bearer ${token}`)
            .send({ name: 'Searchable Customer', phone: `+99890${Math.floor(Math.random() * 10000000).toString().padStart(7, '0')}` });
        expect(created.status).toBe(201);
        const customerId = created.body.data?.id as string;
        expect(typeof customerId).toBe('string');

        const list = await request(app)
            .get('/api/customers?search=Searchable')
            .set('Authorization', `Bearer ${token}`);
        expect(list.status).toBe(200);
        expect(list.body.status).toBe('success');
        expect(Array.isArray(list.body.data)).toBe(true);

        const upd = await request(app)
            .put(`/api/customers/${customerId}`)
            .set('Authorization', `Bearer ${token}`)
            .send({ name: 'Updated Customer' });
        expect(upd.status).toBe(200);
        expect(upd.body.status).toBe('success');
        expect(upd.body.data?.name).toBe('Updated Customer');
    });

    it('POST /api/categories creates a category', async () => {
        const token = await loginAsAdmin();
        const app = createApp();

        const res = await request(app)
            .post('/api/categories')
            .set('Authorization', `Bearer ${token}`)
            .send({ name: 'Food', description: 'Test category' });
        expect(res.status).toBe(201);
        expect(res.body.status).toBe('success');
        expect(res.body.data?.name).toBe('Food');
    });

    it('GET /api/categories lists categories, PUT updates, DELETE removes when empty', async () => {
        const token = await loginAsAdmin();
        const app = createApp();

        const created = await request(app)
            .post('/api/categories')
            .set('Authorization', `Bearer ${token}`)
            .send({ name: `Cat-${Date.now()}`, description: 'x' });
        expect(created.status).toBe(201);
        const categoryId = created.body.data?.id as string;
        expect(typeof categoryId).toBe('string');

        const list = await request(app)
            .get('/api/categories')
            .set('Authorization', `Bearer ${token}`);
        expect(list.status).toBe(200);
        expect(list.body.status).toBe('success');
        expect(Array.isArray(list.body.data)).toBe(true);

        const upd = await request(app)
            .put(`/api/categories/${categoryId}`)
            .set('Authorization', `Bearer ${token}`)
            .send({ description: 'updated' });
        expect(upd.status).toBe(200);
        expect(upd.body.status).toBe('success');
        expect(upd.body.data?.description).toBe('updated');

        const del = await request(app)
            .delete(`/api/categories/${categoryId}`)
            .set('Authorization', `Bearer ${token}`);
        expect(del.status).toBe(200);
        expect(del.body.status).toBe('success');
    });

    it('POST /api/branches creates a branch (admin)', async () => {
        const token = await loginAsAdmin();
        const app = createApp();

        const res = await request(app)
            .post('/api/branches')
            .set('Authorization', `Bearer ${token}`)
            .send({ name: 'Branch 2' });
        expect(res.status).toBe(201);
        expect(res.body.status).toBe('success');
        expect(res.body.data?.name).toBe('Branch 2');
    });

    it('GET /api/branches lists branches and PUT/DELETE works for a new empty branch', async () => {
        const token = await loginAsAdmin();
        const app = createApp();

        const list = await request(app)
            .get('/api/branches')
            .set('Authorization', `Bearer ${token}`);
        expect(list.status).toBe(200);
        expect(list.body.status).toBe('success');
        expect(Array.isArray(list.body.data)).toBe(true);

        const created = await request(app)
            .post('/api/branches')
            .set('Authorization', `Bearer ${token}`)
            .send({ name: `Temp Branch ${Date.now()}` });
        expect(created.status).toBe(201);
        const branchId = created.body.data?.id as string;
        expect(typeof branchId).toBe('string');

        const upd = await request(app)
            .put(`/api/branches/${branchId}`)
            .set('Authorization', `Bearer ${token}`)
            .send({ address: 'Updated Address' });
        expect(upd.status).toBe(200);
        expect(upd.body.status).toBe('success');
        expect(upd.body.data?.address).toBe('Updated Address');

        const del = await request(app)
            .delete(`/api/branches/${branchId}`)
            .set('Authorization', `Bearer ${token}`);
        expect(del.status).toBe(200);
        expect(del.body.status).toBe('success');
    });

    it('PATCH /api/inventory/:id/quantity updates stock quantity', async () => {
        const token = await loginAsAdmin();
        const app = createApp();

        const branchId = TEST_BRANCH_ID;
        const product = await prisma.product.create({
            data: {
                name: 'Inventory Product',
                sku: `SKU-INVENTORY-${Date.now()}`,
                cost_price: 0,
                selling_price: 10,
            },
        });
        const inv = await prisma.inventory.create({
            data: { product_id: product.id, branch_id: branchId, quantity: 3 },
        });

        const res = await request(app)
            .patch(`/api/inventory/${inv.id}/quantity`)
            .set('Authorization', `Bearer ${token}`)
            .send({ quantity: 7 });

        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.data?.quantity).toBe(7);
    });

    it('GET /api/inventory/branch/:branchId and POST /api/inventory/sync work for manager, cashier is forbidden', async () => {
        const app = createApp();
        const adminToken = await loginAsAdmin();

        const managerUsername = `inv_manager_${Date.now()}`;
        const managerPassword = 'manager123';
        const createManager = await request(app)
            .post('/api/users')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
                name: 'Inv Manager',
                username: managerUsername,
                password: managerPassword,
                role: 'MANAGER',
                branch_id: TEST_BRANCH_CODE,
            });
        expect(createManager.status).toBe(201);

        const managerToken = await loginAndGetToken(managerUsername, managerPassword);

        const cashierToken = await loginAsCashier();
        const forbidden = await request(app)
            .get(`/api/inventory/branch/${TEST_BRANCH_CODE}`)
            .set('Authorization', `Bearer ${cashierToken}`);
        expect(forbidden.status).toBe(403);

        const list = await request(app)
            .get(`/api/inventory/branch/${TEST_BRANCH_CODE}`)
            .set('Authorization', `Bearer ${managerToken}`);
        expect(list.status).toBe(200);
        expect(list.body.status).toBe('success');
        expect(Array.isArray(list.body.data)).toBe(true);

        const invRow = list.body.data?.[0];
        expect(invRow?.id).toBeTruthy();

        const sync = await request(app)
            .post('/api/inventory/sync')
            .set('Authorization', `Bearer ${managerToken}`)
            .send({ items: [{ id: invRow.id, quantity: 1 }] });
        expect(sync.status).toBe(200);
        expect(sync.body.status).toBe('success');
    });

    it('POST /api/returns processes return and restores inventory', async () => {
        const token = await loginAsAdmin();
        const app = createApp();

        const branchId = TEST_BRANCH_ID;
        const branchCode = TEST_BRANCH_CODE;
        const product = await prisma.product.create({
            data: {
                name: 'Return Product',
                sku: `SKU-RETURN-${Date.now()}`,
                cost_price: 0,
                selling_price: 50,
            },
        });
        await prisma.inventory.create({
            data: { product_id: product.id, branch_id: branchId, quantity: 5 },
        });

        const orderRes = await request(app)
            .post('/api/orders')
            .set('Authorization', `Bearer ${token}`)
            .send({
                branch_id: branchCode,
                items: [{ product_id: product.id, quantity: 2, price: 50 }],
                payment_method: 'CASH',
                transactions: [{ amount: 100, payment_type: 'CASH' }],
                discount: 0,
                tax: 0,
            });
        expect(orderRes.status).toBe(201);
        const orderId = orderRes.body.data?.id as string;
        expect(typeof orderId).toBe('string');

        const returnRes = await request(app)
            .post('/api/returns')
            .set('Authorization', `Bearer ${token}`)
            .send({
                original_order_id: orderId,
                items: [{ product_id: product.id, quantity: 2 }],
                reason: 'Test return',
            });

        expect(returnRes.status).toBe(201);
        expect(returnRes.body.status).toBe('success');

        const order = await prisma.order.findUnique({ where: { id: orderId } });
        expect(order?.status).toBe('RETURNED');

        const inv = await prisma.inventory.findUnique({
            where: { product_id_branch_id: { product_id: product.id, branch_id: branchId } },
        });
        expect(inv?.quantity).toBe(5);
    });

    it('GET /api/returns lists returns and GET /api/returns/:id returns single return', async () => {
        const token = await loginAsAdmin();
        const app = createApp();

        const list = await request(app)
            .get('/api/returns')
            .set('Authorization', `Bearer ${token}`);
        expect(list.status).toBe(200);
        expect(list.body.status).toBe('success');
        expect(Array.isArray(list.body.data)).toBe(true);

        const first = list.body.data?.[0];
        if (first?.id) {
            const single = await request(app)
                .get(`/api/returns/${first.id}`)
                .set('Authorization', `Bearer ${token}`);
            expect(single.status).toBe(200);
            expect(single.body.status).toBe('success');
            expect(single.body.data?.id).toBe(first.id);
        }
    });

    it('GET /api/analytics/dashboard returns success', async () => {
        const token = await loginAsAdmin();
        const app = createApp();

        const res = await request(app)
            .get('/api/analytics/dashboard')
            .set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(res.body.data?.kpi).toBeTruthy();
    });

    it('GET /api/analytics/cashier-performance is restricted (cashier forbidden, admin allowed)', async () => {
        const app = createApp();
        const cashierToken = await loginAsCashier();
        const forbidden = await request(app)
            .get('/api/analytics/cashier-performance')
            .set('Authorization', `Bearer ${cashierToken}`);
        expect(forbidden.status).toBe(403);

        const adminToken = await loginAsAdmin();
        const ok = await request(app)
            .get('/api/analytics/cashier-performance')
            .set('Authorization', `Bearer ${adminToken}`);
        expect(ok.status).toBe(200);
        expect(ok.body.status).toBe('success');
    });

    it('GET /api/analytics/ai-insights returns success (fallback mode in tests)', async () => {
        const token = await loginAsAdmin();
        const app = createApp();

        const res = await request(app)
            .get('/api/analytics/ai-insights')
            .set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(typeof res.body.ai_powered).toBe('boolean');
        expect(res.body.ai_powered).toBe(false);
    });

    it('GET /api/analytics/ai-forecast returns success (fallback mode in tests)', async () => {
        const token = await loginAsAdmin();
        const app = createApp();

        const res = await request(app)
            .get('/api/analytics/ai-forecast')
            .set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
        expect(typeof res.body.forecasts).toBe('object');
    });
});

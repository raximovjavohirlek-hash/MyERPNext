import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

type BranchCode = 'BRANCH-001' | 'BRANCH-002' | 'BRANCH-003';

async function main() {
    console.log('Seeding initial data...')

    // 1. Asosiy Filial (Main Branch) yaratamiz (frontend ishlatadigan code orqali)
    const branch = await prisma.branch.upsert({
        where: { code: 'BRANCH-001' },
        update: {
            name: 'Main Store',
            address: 'Tashkent, Uzbekistan',
            contact_info: '+998901234567',
        },
        create: {
            code: 'BRANCH-001',
            name: 'Main Store',
            address: 'Tashkent, Uzbekistan',
            contact_info: '+998901234567'
        },
    })

    // Qo'shimcha filiallar (frontend default branch ID lariga mos)
    const branch2 = await prisma.branch.upsert({
        where: { code: 'BRANCH-002' },
        update: {
            name: 'West Branch',
            address: 'West Side, Tashkent',
            contact_info: '+998901234568',
        },
        create: {
            code: 'BRANCH-002',
            name: 'West Branch',
            address: 'West Side, Tashkent',
            contact_info: '+998901234568',
        },
    });

    const branch3 = await prisma.branch.upsert({
        where: { code: 'BRANCH-003' },
        update: {
            name: 'East Branch',
            address: 'East Side, Tashkent',
            contact_info: '+998901234569',
        },
        create: {
            code: 'BRANCH-003',
            name: 'East Branch',
            address: 'East Side, Tashkent',
            contact_info: '+998901234569',
        },
    });

    // 2. Filiallar uchun Settinglar yaratamiz
    for (const b of [branch, branch2, branch3]) {
        await prisma.tenantSettings.upsert({
            where: { branch_id: b.id },
            update: {},
            create: {
                branch_id: b.id,
                store_name: b.name,
                currency: 'UZS',
            },
        });
    }

    // 3. Super Admin foydalanuvchi yaratamiz (parol bcrypt bilan xeshlanadi)
    const adminPassword = 'admin123';
    const hashedPassword = await bcrypt.hash(adminPassword, 10);

    const admin = await prisma.user.upsert({
        where: { username: 'admin' },
        update: { password_hash: hashedPassword }, // Mavjud bo'lsa ham parolni yangilaymiz
        create: {
            name: 'Super Admin',
            username: 'admin',
            password_hash: hashedPassword,
            role: 'ADMIN',
            branch_id: branch.id,
        },
    })

    // 4. Demo katalog (faqat DB bo‘sh bo‘lsa)
    const productCount = await prisma.product.count();
    if (productCount === 0) {
        console.log('📦 Seeding demo catalog (categories, products, inventory)...');

        const categorySeed = [
            { name: 'Drinks', description: 'Water, soda, juices' },
            { name: 'Snacks', description: 'Chips, nuts, chocolates' },
            { name: 'Electronics', description: 'Cables, chargers, peripherals' },
            { name: 'Clothing', description: 'T-shirts, caps, socks' },
            { name: 'Groceries', description: 'Daily essentials' },
        ];

        const categoryIdByName = new Map<string, string>();
        for (const c of categorySeed) {
            const existing = await prisma.category.findFirst({
                where: { name: c.name },
                select: { id: true },
            });
            const created = existing
                ? existing
                : await prisma.category.create({
                      data: { name: c.name, description: c.description },
                      select: { id: true },
                  });
            categoryIdByName.set(c.name, created.id);
        }

        const branches: { id: string; code: BranchCode }[] = [
            { id: branch.id, code: 'BRANCH-001' },
            { id: branch2.id, code: 'BRANCH-002' },
            { id: branch3.id, code: 'BRANCH-003' },
        ];

        const productSeed: Array<{
            name: string;
            sku: string;
            category: string;
            selling_price: number;
            cost_price: number;
            stockByBranch: Record<BranchCode, number>;
        }> = [
            {
                name: 'Coca Cola 1L',
                sku: 'DRK-001',
                category: 'Drinks',
                selling_price: 12000,
                cost_price: 9000,
                stockByBranch: { 'BRANCH-001': 20, 'BRANCH-002': 15, 'BRANCH-003': 15 },
            },
            {
                name: 'Fanta Orange 1L',
                sku: 'DRK-002',
                category: 'Drinks',
                selling_price: 12000,
                cost_price: 9000,
                stockByBranch: { 'BRANCH-001': 25, 'BRANCH-002': 10, 'BRANCH-003': 10 },
            },
            {
                name: 'Lays Classic 120g',
                sku: 'SNK-001',
                category: 'Snacks',
                selling_price: 15000,
                cost_price: 11000,
                stockByBranch: { 'BRANCH-001': 15, 'BRANCH-002': 10, 'BRANCH-003': 5 },
            },
            {
                name: 'Snickers Bar',
                sku: 'SNK-002',
                category: 'Snacks',
                selling_price: 8000,
                cost_price: 5500,
                stockByBranch: { 'BRANCH-001': 50, 'BRANCH-002': 25, 'BRANCH-003': 25 },
            },
            {
                name: 'Apple MacBook Pro 14',
                sku: 'ELC-001',
                category: 'Electronics',
                selling_price: 25000000,
                cost_price: 23000000,
                stockByBranch: { 'BRANCH-001': 3, 'BRANCH-002': 1, 'BRANCH-003': 1 },
            },
            {
                name: 'Logitech Mouse M350',
                sku: 'ELC-002',
                category: 'Electronics',
                selling_price: 280000,
                cost_price: 220000,
                stockByBranch: { 'BRANCH-001': 5, 'BRANCH-002': 5, 'BRANCH-003': 5 },
            },
            {
                name: 'Cotton T-Shirt (White)',
                sku: 'CLO-001',
                category: 'Clothing',
                selling_price: 120000,
                cost_price: 80000,
                stockByBranch: { 'BRANCH-001': 10, 'BRANCH-002': 10, 'BRANCH-003': 5 },
            },
            {
                name: 'Denim Jeans (Blue)',
                sku: 'CLO-002',
                category: 'Clothing',
                selling_price: 350000,
                cost_price: 250000,
                stockByBranch: { 'BRANCH-001': 8, 'BRANCH-002': 5, 'BRANCH-003': 5 },
            },
        ];

        for (const p of productSeed) {
            const category_id = categoryIdByName.get(p.category);
            const product = await prisma.product.upsert({
                where: { sku: p.sku },
                update: {
                    name: p.name,
                    category_id,
                    selling_price: p.selling_price,
                    cost_price: p.cost_price,
                },
                create: {
                    name: p.name,
                    sku: p.sku,
                    category_id,
                    selling_price: p.selling_price,
                    cost_price: p.cost_price,
                },
                select: { id: true, sku: true },
            });

            for (const b of branches) {
                const qty = p.stockByBranch[b.code] ?? 0;
                await prisma.inventory.upsert({
                    where: { product_id_branch_id: { product_id: product.id, branch_id: b.id } },
                    update: { quantity: qty },
                    create: { product_id: product.id, branch_id: b.id, quantity: qty },
                });
            }
        }

        console.log(`✅ Demo products seeded: ${productSeed.length}`);
    } else {
        console.log(`ℹ️ Products already exist (${productCount}). Skipping demo catalog seed.`);
    }

    console.log(`✅ Default Branch Created: ${branch.name}`)
    console.log(`✅ Default Branches Created: ${branch2.name}, ${branch3.name}`)
    console.log(`✅ Default Admin Created: ${admin.username} / ${adminPassword}`)
}

main()
    .catch((e) => {
        console.error(e)
        process.exit(1)
    })
    .finally(async () => {
        await prisma.$disconnect()
    })

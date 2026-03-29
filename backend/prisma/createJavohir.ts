import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('Creating Javohir cashier...');

    // Check if already exists
    const existing = await prisma.user.findUnique({ where: { username: 'javohir' } });
    if (existing) {
        console.log('Javohir already exists:', existing);
        return;
    }

    // Get the first branch to assign
    const branch = await prisma.branch.findFirst();

    const user = await prisma.user.create({
        data: {
            name: 'Javohir',
            username: 'javohir',
            password_hash: 'javohir123',  // Plain text for now (same pattern as admin)
            role: 'CASHIER',
            branch_id: branch?.id || null,
            is_active: true,
        }
    });

    console.log('✅ Javohir kassiri yaratildi:', user);
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });

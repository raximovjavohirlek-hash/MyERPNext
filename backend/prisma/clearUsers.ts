import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('Clearing all users except admin and javohir...');
    const result = await prisma.user.deleteMany({
        where: {
            username: {
                notIn: ['admin', 'javohir'] // Faqat admin va javohir qoladi
            }
        }
    });

    console.log(`Successfully deleted ${result.count} extra users.`);
    const remaining = await prisma.user.findMany({ select: { id: true, name: true, username: true, role: true } });
    console.log('Remaining users:', remaining);
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// Hozirgi plain-text parollar — bularni bcrypt bilan almashtiramiz
const USERS_TO_REHASH: { username: string; plainPassword: string }[] = [
    { username: 'admin', plainPassword: 'admin123' },
    { username: 'javohir', plainPassword: 'javohir123' },
];

async function main() {
    console.log('🔐 Parollarni bcrypt bilan yangilash boshlandi...\n');

    for (const { username, plainPassword } of USERS_TO_REHASH) {
        const user = await prisma.user.findUnique({ where: { username } });

        if (!user) {
            console.log(`⚠️  "${username}" foydalanuvchisi topilmadi — o'tkazib yuborildi`);
            continue;
        }

        // Allaqachon hash qilinganmi tekshir
        if (user.password_hash.startsWith('$2b$') || user.password_hash.startsWith('$2a$')) {
            console.log(`✓  "${username}" parol allaqachon hash qilingan — o'tkazilyapti`);
            continue;
        }

        const hashed = await bcrypt.hash(plainPassword, 12);
        await prisma.user.update({
            where: { id: user.id },
            data: { password_hash: hashed }
        });

        console.log(`✅  "${username}" → parol bcrypt bilan yangilandi (12 ta salt round)`);
    }

    console.log('\n✅ Rehash jarayoni yakunlandi!');

    const users = await prisma.user.findMany({
        select: { username: true, role: true, is_active: true }
    });
    console.log('\nMavjud foydalanuvchilar:');
    console.table(users);
}

main()
    .catch((e) => {
        console.error('❌ Xatolik:', e);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const email = "shivrajjagtap22093@gmail.com"; // YOUR ADMIN EMAIL
  const password = "R@j9009@#";    // YOUR ADMIN PASSWORD
  const hashedPassword = await bcrypt.hash(password, 10);

  const admin = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      name: "Super Admin",
      email: "shivrajjagtap22093@gmail.com",
      mobile: "0000000000",
      password: hashedPassword,
      role: 'SUPER_ADMIN',
      status: 'APPROVED'
    },
  });

  console.log("✅ Super Admin Created:", admin.email);
}

main()
  .catch((e) => console.error(e))
  .finally(async () => await prisma.$disconnect());
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../prisma';

const router = express.Router();
const SECRET = process.env.JWT_SECRET || "secret";

// 1. REGISTER (Owner Sign Up)
router.post('/register', async (req, res) => {
  const { name, email, mobile, password } = req.body; // Added Mobile

  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
        res.status(400).json({ error: "Email already exists" });
        return;
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: { 
        name, email, mobile, 
        password: hashedPassword,
        role: 'OWNER',      // Default Role
        status: 'PENDING'   // Default Status (Waiting for you!)
      }
    });

    res.json({ message: "Registration successful! Wait for Admin Approval." });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 2. LOGIN (Admin & Owner)
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) { res.status(400).json({ error: "User not found" }); return; }

    // CHECK APPROVAL STATUS
    if (user.role !== 'SUPER_ADMIN' && user.status !== 'APPROVED') {
        res.status(403).json({ error: "Account Pending Approval by Admin" });
        return;
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) { res.status(400).json({ error: "Invalid password" }); return; }

    const token = jwt.sign({ userId: user.id, email: user.email, role: user.role }, SECRET, { expiresIn: '7d' });

    res.json({ 
        token, 
        user: { name: user.name, email: user.email, role: user.role } 
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
import express from 'express';
import prisma from '../prisma';
import jwt from 'jsonwebtoken';

const router = express.Router();
const SECRET = process.env.JWT_SECRET || "secret";

// MIDDLEWARE: Check if Super Admin
const isAdmin = (req: any, res: any, next: any) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: "Unauthorized" });

  try {
    const decoded: any = jwt.verify(token, SECRET);
    if (decoded.role !== 'SUPER_ADMIN') throw new Error();
    req.userId = decoded.userId;
    next();
  } catch (e) {
    res.status(403).json({ error: "Admin Access Only" });
  }
};

// 1. GET PENDING OWNERS
router.get('/pending-users', isAdmin, async (req, res) => {
  const users = await prisma.user.findMany({
    where: { role: 'OWNER', status: 'PENDING' }
  });
  res.json(users);
});

// 2. APPROVE OWNER
router.post('/approve', isAdmin, async (req, res) => {
  const { userId } = req.body;
  await prisma.user.update({
    where: { id: userId },
    data: { status: 'APPROVED' }
  });
  res.json({ success: true });
});

// 3. REVENUE DASHBOARD (Simple View)
router.get('/stats', isAdmin, async (req, res) => {
    const totalOwners = await prisma.user.count({ where: { role: 'OWNER' } });
    const totalHotels = await prisma.hotel.count();
    // Logic for revenue calculation will go here later
    res.json({ totalOwners, totalHotels, revenue: 0 }); 
});
// 4. GET ALL HOTELS (For Admin View)
router.get('/hotels', isAdmin, async (req, res) => {
    const hotels = await prisma.hotel.findMany({
        include: { owner: { select: { name: true, email: true, mobile: true } } }
    });
    res.json(hotels);
});

// 5. EXTEND AMC (The "Unlock" Button)
router.post('/extend-amc', isAdmin, async (req, res) => {
    const { hotelId, months } = req.body; // e.g. Extend by 12 months

    try {
        const hotel = await prisma.hotel.findUnique({ where: { id: hotelId } });
        if(!hotel) throw new Error("Hotel not found");

        // Calculate New Date
        // If currently expired, start from TODAY. If active, add to EXISTING expiry.
        const currentExpiry = new Date(hotel.amcExpiry);
        const today = new Date();
        const startDate = currentExpiry < today ? today : currentExpiry;

        const newExpiry = new Date(startDate);
        newExpiry.setMonth(newExpiry.getMonth() + months);

        // Update DB
        await prisma.hotel.update({
            where: { id: hotelId },
            data: { 
                amcExpiry: newExpiry,
                amcStatus: 'ACTIVE' 
            }
        });

        res.json({ success: true, newExpiry });
    } catch (e: any) {
        res.status(500).json({ error: e.message });
    }
});



export default router;
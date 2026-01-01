import express from 'express';
import prisma from '../prisma';
import jwt from 'jsonwebtoken';

const router = express.Router();
const SECRET = process.env.JWT_SECRET || "secret";

// Auth Middleware
const authenticate = (req: any, res: any, next: any) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: "No token" });
  try {
    const decoded: any = jwt.verify(authHeader.split(' ')[1], SECRET);
    req.userId = decoded.userId;
    next();
  } catch (e) { res.status(401).json({ error: "Invalid token" }); }
};

// 1. [POS] CREATE REQUEST (Manager asks to change password)
router.post('/create', async (req, res) => {
    const { licenseKey, username, newPin } = req.body;
    
    try {
        const hotel = await prisma.hotel.findUnique({ where: { licenseKey } });
        if (!hotel) return res.status(404).json({ error: "Invalid Hotel" });

        // Check if there is already a pending request
        const existing = await prisma.passwordRequest.findFirst({
            where: { hotelId: hotel.id, status: 'PENDING' }
        });

        if (existing) {
            return res.status(400).json({ error: "A request is already pending approval." });
        }

        await prisma.passwordRequest.create({
            data: {
                hotelId: hotel.id,
                username,
                newPin,
                role: "MANAGER", // <--- ADD THIS (Required by schema)
                status: "PENDING"
            }
        });

        res.json({ success: true, message: "Request sent to Owner." });
    } catch (e: any) {
        res.status(500).json({ error: e.message });
    }
});

// 2. [PORTAL] GET PENDING REQUESTS (Owner sees this)
router.get('/pending', authenticate, async (req: any, res) => {
    try {
        // Find hotels owned by this user
        const requests = await prisma.passwordRequest.findMany({
            where: {
                hotel: { ownerId: req.userId }, // Only show my hotels
                status: 'PENDING'
            },
            include: {
                hotel: { select: { name: true, licenseKey: true } }
            },
            orderBy: { createdAt: 'desc' }
        });
        
        res.json(requests);
    } catch (e: any) {
        res.status(500).json({ error: e.message });
    }
});

// 3. [PORTAL] APPROVE/REJECT REQUEST
router.post('/resolve', authenticate, async (req: any, res) => {
    const { requestId, action } = req.body; // action = 'APPROVED' or 'REJECTED'

    try {
        const request = await prisma.passwordRequest.findUnique({ 
            where: { id: requestId },
            include: { hotel: true }
        });

        if (!request) return res.status(404).json({ error: "Request not found" });

        // Verify Ownership
        if (request.hotel.ownerId !== req.userId) return res.status(403).json({ error: "Unauthorized" });

        if (action === 'APPROVED') {
            // A. Update the Request Status
            await prisma.passwordRequest.update({
                where: { id: requestId },
                data: { status: 'APPROVED' }
            });

            // B. ACTUALLY UPDATE THE HOTEL PASSWORD
            await prisma.hotel.update({
                where: { id: request.hotelId },
                data: { managerPin: request.newPin }
            });
            // The POS Sync will pick up this new 'managerPin' automatically later

        } else {
            // Reject
            await prisma.passwordRequest.update({
                where: { id: requestId },
                data: { status: 'REJECTED' }
            });
        }

        res.json({ success: true });
    } catch (e: any) {
        res.status(500).json({ error: e.message });
    }
});

export default router;
import express from 'express';
import prisma from '../prisma';
import jwt from 'jsonwebtoken';
import moment from 'moment-timezone'; // REQUIRED: npm install moment-timezone

const router = express.Router();
const SECRET = process.env.JWT_SECRET || "secret";

// HELPER: Get 12:00 AM IST in UTC (For accurate Daily Stats)
const getStartOfTodayIST = () => {
    const nowIST = moment().tz("Asia/Kolkata");
    nowIST.startOf('day'); // Resets to 00:00:00 IST
    return nowIST.toDate(); // Returns equivalent UTC Date object
};

// MIDDLEWARE: Check if user is logged in
const authenticate = (req: any, res: any, next: any) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: "No token provided" });

  const token = authHeader.split(' ')[1];
  try {
    const decoded: any = jwt.verify(token, SECRET);
    req.userId = decoded.userId; // Save ID for next steps
    next();
  } catch (e) {
    return res.status(401).json({ error: "Invalid token" });
  }
};

// ==========================================
// 1. SYNC ROUTE (Orders & Expenses)
// ==========================================
router.post('/sync/upload', async (req, res) => {
    // Matches the structure sent from your updated cloudSync.js
    const { hotelId, data } = req.body; 
    
    try {
        console.log(`📥 Syncing Hotel: ${hotelId}`);
        
        const hotel = await prisma.hotel.findUnique({ where: { licenseKey: hotelId } });
        if(!hotel) return res.status(404).json({ error: "Invalid Hotel ID" });

        if (data.managerUpdate) {
            console.log(`🔐 Updating Manager PIN for ${hotel.name}`);
            await prisma.hotel.update({
                where: { id: hotel.id },
                data: { managerPin: data.managerUpdate.newPin }
            });
        }

        const staffList = data?.employees || data?.employee || [];

        if (staffList.length > 0) {
            console.log(`👥 Syncing ${staffList.length} employees...`);
            
            for (const emp of staffList) {
                await prisma.employee.upsert({
                    where: { 
                        hotelId_username: { 
                            hotelId: hotel.id, 
                            username: emp.username 
                        } 
                    },
                    update: { 
                        name: emp.name, 
                        role: emp.role 
                    },
                    create: {
                        hotelId: hotel.id,
                        name: emp.name,
                        username: emp.username,
                        role: emp.role
                    }
                });
            }
        }

        // A. Process Orders
        // We check 'data.orders' because your POS now wraps items in a 'data' object
        const orders = data?.orders || req.body.orders || []; // Fallback for old POS versions
        
        if (orders.length > 0) {
            console.log(`   Processing ${orders.length} orders...`);
            for (const order of orders) {
                await prisma.salesRecord.create({
                    data: {
                        hotelId: hotel.id,
                        total: order.total,
                        staffName: order.staffName || order.staff_name || 'System',
                        paymentMethod: order.paymentMethod || order.payment_method,
                        recordedAt: new Date(order.createdAt || order.created_at)
                    }
                });
            }
        }

        // B. Process Expenses (NEW)
        const expenses = data?.expenses || [];
        
        if (expenses.length > 0) {
            console.log(`   Processing ${expenses.length} expenses...`);
            for (const exp of expenses) {
                // Ensure your Prisma schema has an 'Expense' model
                await prisma.expense.create({
                    data: {
                        hotelId: hotel.id,
                        description: exp.description,
                        amount: exp.amount,
                        category: exp.category,
                        addedBy: exp.addedBy || 'Admin',
                        date: new Date(exp.createdAt)
                    }
                });
            }
        }

        res.json({ 
            success: true,
            managerPin: hotel.managerPin // Return current PIN after sync
         });
    } catch (e: any) {
        console.error("Sync Error:", e);
        res.status(500).json({ error: e.message });
    }
});

// ==========================================
// 2. GET ALL HOTELS (Dashboard Data)
// ==========================================
// ==========================================
// 2. DASHBOARD: GET ALL HOTELS (With Date Filtering)
// ==========================================
router.get('/', authenticate, async (req: any, res) => {
    try {
        const userId = req.userId;
        const { startDate, endDate } = req.query; // Read query params
        
        const user = await prisma.user.findUnique({ where: { id: userId } });
        if (!user) return res.status(404).json({ error: "User not found" });

        // 1. Define Date Filter
        let dateFilter: any = {};
        
        if (startDate && endDate) {
            // Case A: User selected a specific range
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999); // Include full last day
            dateFilter = {
                gte: new Date(startDate),
                lte: end
            };
        } else {
            // Case B: No range selected = "Lifetime" (All Time)
            dateFilter = undefined; 
        }

        // 2. Find Hotels & Filter Data
        const hotels = await prisma.hotel.findMany({
            where: {
                OR: [
                    { ownerId: userId },
                    { partners: { some: { user: { email: user.email } } } } 
                ]
            },
            include: {
                partners: { include: { user: true } },
                // Apply the Date Filter to Sales & Expenses
                sales: dateFilter ? { where: { recordedAt: dateFilter } } : true,
                expenses: dateFilter ? { where: { date: dateFilter } } : true
            },
            orderBy: { createdAt: 'desc' }
        });

        // 3. Process Data & Calculate Net Revenue
        const processedHotels = hotels.map((hotel: any) => { 
            let myShare = 0;

            if (hotel.ownerId === userId) {
                const totalPartnerShare = hotel.partners.reduce((sum: number, p: any) => sum + p.percentage, 0);
                myShare = 100 - totalPartnerShare;
            } else {
                const partnerRecord = hotel.partners.find((p: any) => p.user.email === user.email);
                myShare = partnerRecord ? partnerRecord.percentage : 0;
            }

            // A. Calculate Financials for the selected period
            const revenue = hotel.sales.reduce((sum: number, sale: any) => sum + sale.total, 0);
            const expense = hotel.expenses.reduce((sum: number, exp: any) => sum + exp.amount, 0);
            const netProfit = revenue - expense;

            // B. Calculate My Earnings based on Share
            const myEarnings = (netProfit * myShare) / 100;

            return {
                id: hotel.id,
                name: hotel.name,
                status: hotel.amcStatus,
                licenseKey: hotel.licenseKey,
                mySharePercentage: myShare,
                stats: {
                    revenue,
                    expense,
                    netProfit,
                    myEarnings: parseFloat(myEarnings.toFixed(2))
                }
            };
        });

        res.json(processedHotels);

    } catch (e: any) {
        console.error("Dashboard Fetch Error:", e);
        res.status(500).json({ error: "Failed to load dashboard data" });
    }
});

// ==========================================
// 3. CREATE NEW HOTEL
// ==========================================
router.post('/create', authenticate, async (req: any, res) => {
  const { name, investmentPercentage, managerName, partners } = req.body; 
  
  const expiryDate = new Date();
  expiryDate.setDate(expiryDate.getDate() + 15);

  try {
    const hotel = await prisma.hotel.create({
      data: {
        name,
        managerName: managerName || "Main Manager", // <--- Save it
        licenseKey: "ZEN-" + Math.floor(10000 + Math.random() * 90000),
        masterPassword: Math.floor(1000 + Math.random() * 9000).toString(),
        managerId: "MGR-" + Math.floor(10 + Math.random() * 90),
        managerPin: Math.floor(1000 + Math.random() * 9000).toString(),
        amcStatus: 'TRIAL',
        amcExpiry: expiryDate,
        ownerId: req.userId,
      }
    });

    if (partners && partners.length > 0) {
        for (const p of partners) {
            const partnerUser = await prisma.user.findUnique({ where: { email: p.email } });
            if (partnerUser) {
                await prisma.partnership.create({
                    data: {
                        userId: partnerUser.id,
                        hotelId: hotel.id,
                        percentage: parseFloat(p.percentage)
                    }
                });
            }
        }
    }

    res.json(hotel);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ==========================================
// 4. POS ACTIVATION
// ==========================================
router.post('/activate', async (req, res) => {
    const { licenseKey, password } = req.body;

    const hotel = await prisma.hotel.findUnique({ where: { licenseKey } });

    if(!hotel) {
        res.status(400).json({ success: false, error: "Invalid License Key" });
        return; 
    }

    if(hotel.masterPassword !== password) {
        res.status(400).json({ success: false, error: "Wrong Master Password" });
        return;
    }

    const today = new Date();
    const isExpired = new Date(hotel.amcExpiry) < today;
    
    if (isExpired && hotel.amcStatus !== 'EXPIRED') {
        await prisma.hotel.update({ where: { id: hotel.id }, data: { amcStatus: 'EXPIRED' } });
    }

    res.json({ 
        success: true, 
        hotelName: hotel.name, 
        token: "session-token",
        managerId: hotel.managerId, 
        managerPin: hotel.managerPin,
        amcExpiry: hotel.amcExpiry,
        amcStatus: isExpired ? 'EXPIRED' : hotel.amcStatus
    });
});

// ==========================================
// 5. SYNC STATUS CHECK
// ==========================================
router.get('/sync/:licenseKey', async (req, res) => {
    const { licenseKey } = req.params;
    const hotel = await prisma.hotel.findUnique({ where: { licenseKey } });
    
    if(!hotel) return res.status(404).json({ success: false });

    const isExpired = new Date(hotel.amcExpiry) < new Date();

    res.json({
        success: true,
        amcExpiry: hotel.amcExpiry,
        amcStatus: isExpired ? 'EXPIRED' : hotel.amcStatus,
        managerPin: hotel.managerPin
    });
});

// ==========================================
// 6. DELETE HOTEL
// ==========================================
router.delete('/:id', authenticate, async (req: any, res) => {
    const hotelId = parseInt(req.params.id);

    try {
        const hotel = await prisma.hotel.findUnique({ where: { id: hotelId } });
        
        if (!hotel) return res.status(404).json({ error: "Hotel not found" });
        if (hotel.ownerId !== req.userId) return res.status(403).json({ error: "Unauthorized" });

        await prisma.partnership.deleteMany({ where: { hotelId } });

        // Clean up linked data to prevent foreign key errors
        await prisma.salesRecord.deleteMany({ where: { hotelId } });
        try {
            // Optional: wrap in try-catch in case Expense table doesn't exist yet in all envs
            await prisma.expense.deleteMany({ where: { hotelId } });
        } catch(e) { console.log("Skipping expense deletion"); }

        await prisma.hotel.delete({ where: { id: hotelId } });

        res.json({ success: true, message: "Hotel deleted successfully" });
    } catch (e: any) {
        console.error("Delete Error:", e);
        res.status(500).json({ error: "Failed to delete hotel" });
    }
});

router.post('/report', authenticate, async (req: any, res) => {
    const { licenseKey, masterPassword, startDate, endDate } = req.body;
    const userId = req.userId;
    

    try {
        // 1. Verify Ownership / Access
        const hotel = await prisma.hotel.findUnique({
            where: { licenseKey, masterPassword },
            include: { partners: { include: { user: true } } }
        });

        if (!hotel) return res.status(404).json({ error: "Hotel not found" });

        // Check if requester is Owner OR Partner
        const isOwner = hotel.ownerId === userId;
        const isPartner = hotel.partners.some((p: any) => p.user.id === userId);
        
        if (!isOwner && !isPartner) return res.status(403).json({ error: "Unauthorized" });

        const employees = await prisma.employee.findMany({
            where: { hotelId: hotel.id }
        });

        // 2. Prepare Date Filter
        // Ensure we cover the full 'endDate' by setting time to 23:59:59
        const start = new Date(startDate);
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999); 

        // 3. Fetch Data
        const orders = await prisma.salesRecord.findMany({
            where: {
                hotelId: hotel.id,
                recordedAt: {
                    gte: start,
                    lte: end
                }
            },
            orderBy: { recordedAt: 'desc' }
        });

        const expenses = await prisma.expense.findMany({
            where: {
                hotelId: hotel.id,
                date: {
                    gte: start,
                    lte: end
                }
            },
            orderBy: { date: 'desc' }
        });

        // 4. Calculate Aggregates
        const totalRevenue = orders.reduce((sum: number, o: any) => sum + o.total, 0);
        const totalExpense = expenses.reduce((sum: number, e: any) => sum + e.amount, 0);
        const netProfit = totalRevenue - totalExpense;
        
        // Avoid division by zero for margin
        const profitMargin = totalRevenue > 0 
            ? ((netProfit / totalRevenue) * 100).toFixed(1) 
            : "0";

        // 5. Return Report Payload
        res.json({
            hotelName: hotel.name,
            licenseKey: hotel.licenseKey,
            masterPassword: hotel.masterPassword,
            managerDetails: {
                name: hotel.managerName,
                id: hotel.managerId,
                currentPin: hotel.managerPin // <--- Owner can now see the updated pin
            },
            employees,
            period: { start, end },
            stats: {
                totalRevenue,
                totalExpense,
                netProfit,
                profitMargin,
                orderCount: orders.length
            },
            orders,   // Full list for the table
            expenses  // Full list for the table
        });

    } catch (e: any) {
        console.error("Report Error:", e);
        res.status(500).json({ error: "Failed to generate report" });
    }
});


export default router;
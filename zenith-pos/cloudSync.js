const axios = require('axios');
const db = require('./db');
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const LICENSE_FILE = path.join(app.getPath('userData'), 'license_data.json');
// Update this to your real cloud API
const CLOUD_URL = "http://localhost:8000/api"; 

// --- HELPER: GET 12 AM IST IN UTC FORMAT ---
const getISTStartOfDay = () => {
    const now = new Date();
    // 1. Get current time in India as string
    const istString = now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" });
    const istDate = new Date(istString);
    
    // 2. Reset to 00:00:00
    istDate.setHours(0, 0, 0, 0);
    
    // 3. Convert 12:00 AM IST to UTC Timestamp
    // (12:00 AM IST is 6:30 PM UTC previous day)
    return new Date(istDate.getTime() - (5.5 * 60 * 60 * 1000)).toISOString();
};

const startSyncService = () => {
    console.log("☁️ Cloud Sync Service Started (IST Mode)...");

    setInterval(async () => {
        if (!fs.existsSync(LICENSE_FILE)) return;
        const license = JSON.parse(fs.readFileSync(LICENSE_FILE));

        try {
            // =================================================
            // 1. PREPARE DAILY SNAPSHOT (RESETS AT 12 AM IST)
            // =================================================
            const istStartOfDay = getISTStartOfDay();

            // A. Calculate Today's Revenue (IST)
            const revResult = await db('orders')
                .sum('total as total')
                .where('created_at', '>=', istStartOfDay);
            const todayRevenue = revResult[0].total || 0;

            // B. Calculate Today's Expense (IST)
            const expResult = await db('expenses')
                .sum('amount as total')
                .where('date', '>=', istStartOfDay);
            const todayExpense = expResult[0].total || 0;

            const todayNet = todayRevenue - todayExpense;

            // C. Fetch Manager & Employees
            

            const allEmployees = await db('users').select('name', 'username', 'role');

            // =================================================
            // 2. FETCH UNSYNCED DATA
            // =================================================
            
            // A. Orders
            const unsyncedOrders = await db('orders')
                .select('*')
                .where(function() {
                    this.where('is_synced', 0).orWhereNull('is_synced');
                })
                .limit(10);

            // B. Expenses
            const unsyncedExpenses = await db('expenses')
                .select('*')
                .where(function() {
                    this.where('is_synced', 0).orWhereNull('is_synced');
                })
                .limit(10);

            // --- CRITICAL FIX START ---
            // Don't stop if there are no orders/expenses. 
            // Continue if there are employees or manager updates to sync.
            if (unsyncedOrders.length === 0 && unsyncedExpenses.length === 0 && allEmployees.length === 0 && !managerUpdate) return;
            // --- CRITICAL FIX END ---

            console.log(`☁️ Syncing: ${unsyncedOrders.length} Orders, ${unsyncedExpenses.length} Expenses, ${allEmployees.length} Staff...`);

            // =================================================
            // 3. SEND TO CLOUD
            // =================================================
            const payload = {
                hotelId: license.hotelId,
                licenseKey: license.licenseKey,
                
                // Dashboard Stats
                stats: {
                    revenue: todayRevenue,
                    expense: todayExpense,
                    netRevenue: todayNet,
                    date: istStartOfDay
                },

                // Detailed Lists
                data: {
                    //managerUpdate,
                    employees: allEmployees,
                    orders: unsyncedOrders.map(o => ({
                        localId: o.id,
                        total: o.total,
                        items: o.items,
                        paymentMethod: o.payment_method,
                        staffName: o.staff_name,
                        staffId: o.staff_id,
                        createdAt: o.created_at
                    })),
                    expenses: unsyncedExpenses.map(e => ({
                        localId: e.id,
                        description: e.description,
                        amount: e.amount,
                        category: e.category,
                        addedBy: e.added_by,
                        createdAt: e.date
                    }))
                }
            };

            const res = await axios.post(`${CLOUD_URL}/hotels/sync/upload`, payload);

            // =================================================
            // 4. UPDATE LOCAL STATUS
            // =================================================
            if (res.data.success) {

                if (res.data.managerPin) {
                    const localManager = await db('users').where('role', 'MANAGER').first();
                    
                    // Only update if it's different (prevents unnecessary DB writes)
                    if (localManager && localManager.password !== res.data.managerPin) {
                        console.log(`🔐 Auto-Updating Manager Password to: ${res.data.managerPin}`);
                        await db('users')
                            .where('role', 'MANAGER')
                            .update({ password: res.data.managerPin });
                    }
                }

                // Mark Orders as Synced
                if(unsyncedOrders.length > 0) {
                    const oIds = unsyncedOrders.map(o => o.id);
                    await db('orders').whereIn('id', oIds).update({ is_synced: 1 });
                }
                
                // Mark Expenses as Synced
                if(unsyncedExpenses.length > 0) {
                    const eIds = unsyncedExpenses.map(e => e.id);
                    await db('expenses').whereIn('id', eIds).update({ is_synced: 1 });
                }

                console.log(`✅ Sync Complete: Rev ₹${todayRevenue} | Exp ₹${todayExpense}`);
            }

        } catch (e) {
            if (e.response) console.error(`❌ Server Error: ${e.response.status} - ${e.response.data?.error || e.message}`);
            else console.error(`❌ Sync Error: ${e.message}`);
        }
    }, 30000); // 30 Seconds
};

module.exports = startSyncService;
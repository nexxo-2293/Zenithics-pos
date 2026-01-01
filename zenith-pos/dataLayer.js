const axios = require('axios');
const db = require('./db');
const { app } = require('electron');
const fs = require('fs');
const path = require('path');

// CONFIG FILE (Stores: "MASTER" or "CLIENT" + Master IP)
const CONFIG_FILE = path.join(app.getPath('userData'), 'network_config.json');

let config = { role: 'MASTER', masterIp: 'localhost' }; 

// Load Config on Startup
if (fs.existsSync(CONFIG_FILE)) {
    config = JSON.parse(fs.readFileSync(CONFIG_FILE));
} else {
    // Default to Master
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config));
}

const MASTER_URL = `http://${config.masterIp}:3001`;

const DataLayer = {
    getConfig: () => config,
    
    saveConfig: (newConfig) => {
        config = newConfig;
        fs.writeFileSync(CONFIG_FILE, JSON.stringify(config));
    },

    // --- INITIALIZE PRODUCT TABLE (With Image Support) ---
    initProducts: async () => {
        if (config.role !== 'MASTER') return;
        try {
            const hasTable = await db.schema.hasTable('products');
            if (!hasTable) {
                await db.schema.createTable('products', (table) => {
                    table.increments('id');
                    table.string('name');
                    table.float('price');
                    table.string('category');
                    table.string('image'); // Image URL support
                });
            } else {
                // Auto-migration for existing users
                const hasImage = await db.schema.hasColumn('products', 'image');
                if (!hasImage) {
                    await db.schema.table('products', (table) => table.string('image'));
                    console.log("✅ Database Updated: Added image column to products");
                }
            }
        } catch (e) { console.error("Product DB Init Error", e); }
    },

    // ==========================================
    // 1. TABLES & PRODUCTS
    // ==========================================
    getTables: async () => {
        if (config.role === 'MASTER') {
            return await db('tables').select('*');
        } else {
            const res = await axios.get(`${MASTER_URL}/tables`);
            return res.data;
        }
    },

    updateTable: async (tableId, status, orderId) => {
        if (config.role === 'MASTER') {
            await db('tables').where('id', tableId).update({ status, current_order_id: orderId });
            return { success: true };
        } else {
            const res = await axios.post(`${MASTER_URL}/tables/update`, { tableId, status, orderId });
            return res.data;
        }
    },

    getProducts: async () => {
        if (config.role === 'MASTER') {
            return await db('products').select('*');
        } else {
            const res = await axios.get(`${MASTER_URL}/products`);
            return res.data;
        }
    },
    
    // --- FIXED CREATE ORDER FUNCTION ---
    // --- FIXED CREATE ORDER (APPEND MODE) ---
    createOrder: async (orderData) => {
         if (config.role === 'MASTER') {
            
            let orderId = orderData.existingOrderId;
            let tokenNumber = 0;

            // SCENARIO A: NEW ORDER (First KOT)
            if (!orderId) {
                const [newId] = await db('orders').insert({
                    total: orderData.total, // Initial total
                    payment_method: orderData.paymentMethod,
                    created_at: new Date(),
                    staff_name: orderData.staffName || 'System',
                    staff_id: orderData.staffId || 'SYS',
                    is_synced: false
                });
                orderId = newId;
                tokenNumber = 100 + newId;
            } 
            // SCENARIO B: EXISTING ORDER (Subsequent KOTs)
            else {
                // Update the total of the existing order
                const existingOrder = await db('orders').where('id', orderId).first();
                const newTotal = (existingOrder ? existingOrder.total : 0) + orderData.total;
                
                await db('orders').where('id', orderId).update({ 
                    total: newTotal,
                    // Update timestamp to reflect latest activity
                    created_at: new Date() 
                });
                tokenNumber = 100 + orderId;
            }

            // 2. Insert Items into 'order_items' table linked to 'orderId'
            if (orderData.items && orderData.items.length > 0) {
                const itemsToInsert = orderData.items.map(item => ({
                    order_id: orderId, // Links to the CORRECT Order ID
                    name: item.name,
                    price: item.price,
                    category: item.category,
                    is_veg: item.is_veg ? 1 : 0 
                }));
                await db('order_items').insert(itemsToInsert);
            }

            return { success: true, orderId, tokenNumber }; 

        } else {
            // Client Mode: Forward to Master
            const res = await axios.post(`${MASTER_URL}/orders/create`, orderData);
            return res.data;
        }
    },


    // --- ADD THIS NEW FUNCTION TO DataLayer OBJECT ---
    initOrders: async () => {
        if (config.role !== 'MASTER') return;
        try {
            // 1. Ensure 'orders' table exists
            if (!(await db.schema.hasTable('orders'))) {
                await db.schema.createTable('orders', (table) => {
                    table.increments('id');
                    table.float('total');
                    table.string('payment_method');
                    table.dateTime('created_at');
                    table.string('staff_name');
                    table.string('staff_id');
                    table.string('category');
                    table.boolean('is_synced');
                });
                console.log("✅ Created 'orders' table");
            }

            // 2. Ensure 'order_items' table exists & has columns
            if (!(await db.schema.hasTable('order_items'))) {
                await db.schema.createTable('order_items', (table) => {
                    table.increments('id');
                    table.integer('order_id');
                    table.string('name');
                    table.float('price');
                    table.string('category'); // <--- The column you were missing
                    table.integer('is_veg');
                });
                console.log("✅ Created 'order_items' table");
            } else {
                // --- AUTO-FIX FOR EXISTING TABLES ---
                const hasCategory = await db.schema.hasColumn('order_items', 'category');
                if (!hasCategory) {
                    await db.schema.table('order_items', t => t.string('category'));
                    console.log("✅ Database Fixed: Added 'category' column to order_items");
                }
                
                const hasVeg = await db.schema.hasColumn('order_items', 'is_veg');
                if (!hasVeg) {
                    await db.schema.table('order_items', t => t.integer('is_veg'));
                    console.log("✅ Database Fixed: Added 'is_veg' column to order_items");
                }
            }
        } catch (e) { console.error("Order DB Init Error:", e); }
    },

    // ==========================================
    // 2. EXPENSE LOGIC (FIXED FOR DATE FILTERING)
    // ==========================================
    initExpenses: async () => {
        if (config.role !== 'MASTER') return; 
        try {
            const exists = await db.schema.hasTable('expenses');
            if (!exists) {
                await db.schema.createTable('expenses', (table) => {
                    table.increments('id');
                    table.string('description');
                    table.float('amount');
                    table.string('category');
                    table.string('date');
                    table.string('added_by');
                    table.integer('is_synced').defaultTo(0);
                });
                console.log("✅ Created 'expenses' table");
            } else {
                try { await db.raw("ALTER TABLE expenses ADD COLUMN added_by TEXT"); } catch (e) {}
                try { await db.raw("ALTER TABLE expenses ADD COLUMN is_synced INTEGER DEFAULT 0"); } catch (e) {}
            }
        } catch (e) { console.error("DataLayer Init Error:", e); }
    },

    // Updated to accept date filtering
// --- FIXED: GET EXPENSES (Robust Date Filter) ---
    getExpenses: async (dateStr) => {
        if (config.role === 'MASTER') {
            // If date is provided, filter by it. If not, return LAST 50 (for general view)
            if (dateStr) {
                return await db('expenses')
                    .where('date', 'like', `${dateStr}%`) // Matches YYYY-MM-DD...
                    .orderBy('id', 'desc');
            } else {
                return await db('expenses').select('*').orderBy('id', 'desc').limit(50);
            }
        } else {
            const res = await axios.get(`${MASTER_URL}/expenses`, { params: { date: dateStr } });
            return res.data; 
        }
    },

    addExpense: async (data) => {
        if (config.role === 'MASTER') {
            await db('expenses').insert({ ...data, is_synced: 0 });
            return { success: true };
        } else {
            const res = await axios.post(`${MASTER_URL}/expenses/add`, data);
            return res.data;
        }
    },

    deleteExpense: async (id) => {
        if (config.role === 'MASTER') {
            await db('expenses').where('id', id).del();
            return { success: true };
        } else {
            const res = await axios.post(`${MASTER_URL}/expenses/delete`, { id });
            return res.data;
        }
    },

// --- FIXED DASHBOARD REPORT (Matches partial dates) ---
    // --- FIXED DASHBOARD REPORT (Matches Existing Data Strings) ---
    getDailyReport: async (dateStr) => {
        if (config.role !== 'MASTER') return { success: false, error: "Host Only" };

        // 1. Determine the Target Date String (e.g., "2025-12-29")
        // If dateStr comes from frontend, it's already "YYYY-MM-DD". 
        // If not, we generate today's date in that format.
        const targetDate = dateStr || new Date().toLocaleDateString('en-CA');

        try {
            // 2. Fetch Recent Data (Grab enough history to cover the day)
            // We fetch the last 1000 orders to be safe.
            const allOrders = await db('orders').select('*').orderBy('id', 'desc').limit(1000);
            const allExpenses = await db('expenses').select('*').orderBy('id', 'desc').limit(200);

            // 3. Filter in JavaScript (Matches your existing logic)
            // This is robust: it creates a real Date object from whatever string is in the DB
            // and compares it to your selected date.
            const dayOrders = allOrders.filter(o => {
                if (!o.created_at) return false;
                const recordDate = new Date(o.created_at).toLocaleDateString('en-CA');
                return recordDate === targetDate;
            });

            const dayExpenses = allExpenses.filter(e => {
                if (!e.date) return false;
                const recordDate = new Date(e.date).toLocaleDateString('en-CA');
                return recordDate === targetDate;
            });

            // 4. Calculate Stats
            const totalSales = dayOrders.reduce((sum, o) => sum + (o.total || 0), 0);
            const totalExp = dayExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);

            return { 
                sales: totalSales, 
                expenses: totalExp, 
                net: totalSales - totalExp,
                orderCount: dayOrders.length,
                ordersList: dayOrders,
                expensesList: dayExpenses
            };

        } catch (e) {
            console.error("Report Error:", e);
            return { sales: 0, expenses: 0, net: 0, orderCount: 0, ordersList: [], expensesList: [] };
        }
    },

    // ==========================================
    // 3. USER & AUTH LOGIC
    // ==========================================
    initUsers: async (defaultManagerPin = '1234') => {
        if (config.role !== 'MASTER') return;
        try {
            const hasTable = await db.schema.hasTable('users');
            if (!hasTable) {
                await db.schema.createTable('users', (table) => {
                    table.increments('id');
                    table.string('name');
                    table.string('username').unique();
                    table.string('password'); 
                    table.string('role');     
                });
                await db('users').insert({
                    name: 'Main Manager',
                    username: 'MANAGER',
                    password: defaultManagerPin,
                    role: 'MANAGER'
                });
                console.log("✅ Created 'users' table.");
            }
        } catch (e) { console.error("User Init Error:", e); }
    },

    loginUser: async (username, password) => {
        if (config.role === 'MASTER') {
            const user = await db('users').where({ username, password }).first();
            if (user) return { success: true, user };
            return { success: false, error: "Invalid Credentials" };
        } else {
            try {
                const res = await axios.post(`${MASTER_URL}/auth/login`, { username, password });
                return res.data;
            } catch (e) { return { success: false, error: "Login failed" }; }
        }
    },

    verifyManagerPin: async (pin) => {
        if (config.role === 'MASTER') {
            const manager = await db('users').where({ role: 'MANAGER', password: pin }).first();
            return !!manager; 
        } else {
            try {
                const res = await axios.post(`${MASTER_URL}/auth/verify-pin`, { pin });
                return res.data.success;
            } catch (e) { return false; }
        }
    },

    updatePassword: async (userId, newPassword) => {
        if (config.role === 'MASTER') {
            await db('users').where('id', userId).update({ password: newPassword });
            return { success: true };
        } else {
             try {
                const res = await axios.post(`${MASTER_URL}/users/update-password`, { userId, newPassword });
                return res.data;
             } catch(e) { return { success: false, error: e.message }; }
        }
    },
    
    getAllUsers: async () => {
        if (config.role === 'MASTER') {
            return await db('users').select('id', 'name', 'username', 'role');
        } else {
            const res = await axios.get(`${MASTER_URL}/users`);
            return res.data;
        }
    },

    createUser: async (userData) => {
        if (config.role === 'MASTER') {
            try {
                await db('users').insert(userData);
                return { success: true };
            } catch(e) { return { success: false, error: "Username taken" }; }
        } else {
            const res = await axios.post(`${MASTER_URL}/users/create`, userData);
            return res.data;
        }
    }
};

module.exports = DataLayer;
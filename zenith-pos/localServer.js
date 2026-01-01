const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const db = require('./db'); // Your existing SQLite setup
const ip = require('ip');

function startLocalServer(port = 3001) {
    const app = express();
    const server = http.createServer(app);
    const io = new Server(server, { cors: { origin: "*" } });

    app.use(cors());
    app.use(express.json());

    // --- 1. API ROUTES (Expose DB methods) ---

    // GET TABLES
    app.get('/tables', async (req, res) => {
        try {
            const tables = await db('tables').select('*');
            res.json(tables);
        } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // UPDATE TABLE (And Notify Everyone)
    app.post('/tables/update', async (req, res) => {
        const { tableId, status, orderId } = req.body;
        try {
            await db('tables').where('id', tableId).update({ status, current_order_id: orderId });
            
            // 🔥 REAL-TIME NOTIFICATION
            io.emit('table-update', { tableId, status, orderId }); 
            
            res.json({ success: true });
        } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // CREATE ORDER (Centralized ID Generation)
    app.post('/orders/create', async (req, res) => {
        const { total, paymentMethod, items, existingOrderId } = req.body;
        
        try {
            // Logic: If existingOrderId provided, update it. Else create new.
            // Simplified for brevity:
            
            const [orderId] = await db('orders').insert({
                total: total,
                payment_method: paymentMethod,
                created_at: new Date()
            });
            
            // Insert Items...
            // (You would insert items into order_items table here)

            // Generate Token
            const tokenNumber = Math.floor(100 + Math.random() * 900); // Or strict increment logic

            res.json({ success: true, orderId, tokenNumber });
        } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // GET PRODUCTS
    app.get('/products', async (req, res) => {
        const products = await db('products').select('*');
        res.json(products);
    });

    // --- START SERVER ---
    server.listen(port, () => {
        console.log(`🚀 LOCAL SERVER RUNNING ON: http://${ip.address()}:${port}`);
    });

    return { io, ip: ip.address() };
}

module.exports = startLocalServer;
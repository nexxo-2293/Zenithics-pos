const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./db'); // Connects to your Host DB
const app = express();

app.use(cors());
app.use(express.json());

// --- 1. SERVE THE REACT APP ---
// This lets phones load the UI by visiting http://YOUR_IP:4000
app.use(express.static(path.join(__dirname, 'frontend/dist')));

// --- 2. API ENDPOINTS (For Phones) ---

// Get Menu
app.get('/api/products', async (req, res) => {
  try {
    const products = await db('products').select('*');
    res.json(products);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Get Tables
app.get('/api/tables', async (req, res) => {
  try {
    const tables = await db('tables').select('*');
    res.json(tables);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Update Table (Occupy or Clear)
app.post('/api/tables/update', async (req, res) => {
    try {
        const { tableId, status, orderId } = req.body;
        await db('tables').where('id', tableId).update({ 
            status, 
            current_order_id: orderId || null 
        });
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Create Order (From Phone)
app.post('/api/orders', async (req, res) => {
  try {
    const orderData = req.body;
    
    // Generate Token
    const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
    const result = await db('orders')
        .where('created_at', '>=', startOfDay.toISOString())
        .count('id as count').first();
    const nextToken = (result.count || 0) + 1;

    // Save Order
    const [orderId] = await db('orders').insert({
      token_number: nextToken,
      total: orderData.total,
      payment_method: orderData.paymentMethod,
      created_at: new Date().toISOString()
    });

    // Save Items
    const itemsToInsert = orderData.items.map(item => ({
      order_id: orderId, name: item.name, price: item.price, quantity: 1
    }));
    await db('order_items').insert(itemsToInsert);

    res.json({ success: true, orderId, tokenNumber: nextToken });
    console.log(`📱 Mobile Order Received: Token #${nextToken}`);

  } catch(e) { 
    res.status(500).json({ success: false, error: e.message }); 
  }
});

// --- 3. CATCH-ALL (For React Router) ---
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'frontend/dist', 'index.html'));
});

function startServer() {
  app.listen(4000, '0.0.0.0', () => {
    console.log('🚀 Waiter Server running on Port 4000');
    console.log('👉 To connect phone: http://YOUR_PC_IP:4000');
  });
}

module.exports = startServer;
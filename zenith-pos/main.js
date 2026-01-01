const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const axios = require('axios');
const fs = require('fs');
const escpos = require('escpos');

// Try/Catch optional dependencies (Prevents crash if USB driver missing)
try { escpos.USB = require('escpos-usb'); } catch(e) { console.warn("USB Driver not found"); }

// --- INTERNAL MODULES ---
const db = require('./db'); 
const startLocalServer = require('./localServer');
const DataLayer = require('./dataLayer');
const serverApi = require('./serverApi');
const startSyncService = require('./cloudSync');
const { createQRCode } = require('./paymentservice'); 

const LICENSE_FILE = path.join(app.getPath('userData'), 'license_data.json');
let mainWindow;
let localServerInstance;


// ==========================================
// 1. REGISTER IPC HANDLERS (FIRST!)
// ==========================================
// We register these immediately to avoid race conditions.

// --- LICENSE HANDLERS ---
ipcMain.handle('check-license', async () => {
    console.log("🔍 Checking License...");
    if (fs.existsSync(LICENSE_FILE)) {
        try {
            const data = JSON.parse(fs.readFileSync(LICENSE_FILE));
            const today = new Date();
            const expiry = new Date(data.amcExpiry);
            
            if (today > expiry) {
                return { success: false, error: "TRIAL_EXPIRED", hotelName: data.hotelName };
            }
            return { success: true, hotelName: data.hotelName };
        } catch (e) {
            return { success: false, error: "License Corrupt" };
        }
    }
    return { success: false, error: "No License Found" };
});

ipcMain.handle('sync-license', async () => {
    if (!fs.existsSync(LICENSE_FILE)) return { success: false, error: "No License File" };
    try {
        const currentData = JSON.parse(fs.readFileSync(LICENSE_FILE));
        const response = await serverApi.syncLicense(currentData.hotelId);
        
        if (response.success) {
            fs.writeFileSync(LICENSE_FILE, JSON.stringify({
                ...currentData,
                amcExpiry: response.amcExpiry,
                amcStatus: response.amcStatus
            }));

            if (response.managerPin) {
                console.log(`🔐 Syncing Manager Password to: ${response.managerPin}`);
                await db('users')
                    .where('role', 'MANAGER')
                    .update({ password: response.managerPin });
            }

            return { success: true, newExpiry: response.amcExpiry };
        }
        return { success: false, error: "Sync Failed" };
    } catch (e) { return { success: false, error: e.message }; }
});

ipcMain.handle('activate-app', async (event, { hotelId, password }) => {
    try {
        const result = await serverApi.activateLicense(hotelId, password);
        if (result.success) {
            if(result.amcStatus === 'EXPIRED') return { success: false, error: "License Expired" };

            // Save License File
            fs.writeFileSync(LICENSE_FILE, JSON.stringify({
                hotelId, hotelName: result.hotelName,
                activatedAt: new Date().toISOString(),
                amcExpiry: result.amcExpiry, amcStatus: result.amcStatus
            }));

            // Create/Update Manager in Local DB
            // (Ensure Users table exists first)
            await DataLayer.initUsers(result.managerPin); 
            
            // Just in case initUsers didn't catch it or we need to force update:
            const existingMgr = await db('users').where('role', 'MANAGER').first();
            if(!existingMgr) {
                await db('users').insert({
                    username: result.managerId, 
                    password: result.managerPin,
                    name: 'Manager', 
                    role: 'MANAGER', 
                    is_first_login: true
                });
            }
            return { success: true, hotelName: result.hotelName, managerId: result.managerId, managerPin: result.managerPin };
        }
        return { success: false, error: result.error };
    } catch (e) { return { success: false, error: e.message }; }
});

ipcMain.handle('deactivate-app', async () => {
    if(fs.existsSync(LICENSE_FILE)) fs.unlinkSync(LICENSE_FILE);
    return { success: true };
});

// --- AUTH & USER MANAGEMENT ---
ipcMain.handle('db-login', async (event, { username, password }) => {
    return await DataLayer.loginUser(username, password);
});
// Alias for compatibility
ipcMain.handle('login-user', async (e, data) => DataLayer.loginUser(data.username, data.password));

ipcMain.handle('db-verify-manager', async (event, pin) => {
    return await DataLayer.verifyManagerPin(pin);
});

ipcMain.handle('db-update-password', async (event, { userId, newPass }) => {
    return await DataLayer.updatePassword(userId, newPass);
});
// Alias for compatibility
ipcMain.handle('change-password', async (e, { userId, newPassword }) => DataLayer.updatePassword(userId, newPassword));

ipcMain.handle('request-password-change', async (event, { username, newPass }) => {
    try {
        // 1. Get License Data to identify Hotel
        if (!fs.existsSync(LICENSE_FILE)) return { success: false, error: "License not found" };
        const license = JSON.parse(fs.readFileSync(LICENSE_FILE));

        // 2. Send to Cloud API
        // Replace 'http://localhost:8000/api' with your real Cloud URL
        const CLOUD_URL = "http://localhost:8000/api"; 
        
        const res = await axios.post(`${CLOUD_URL}/requests/create`, {
            licenseKey: license.hotelId, // Sending License Key to identify hotel
            username: username,
            newPin: newPass,
            role: 'MANAGER'
        });

        return { success: true };
    } catch (e) {
        console.error("Cloud Request Error:", e.message);
        return { success: false, error: e.response?.data?.error || "Cannot connect to Cloud" };
    }
});

ipcMain.handle('get-all-users', async () => DataLayer.getAllUsers());
ipcMain.handle('get-employees', async () => DataLayer.getAllUsers()); // Alias

ipcMain.handle('create-user', async (event, userData) => {
    return await DataLayer.createUser(userData);
});

ipcMain.handle('add-employee', async (e, { name, role }) => {
    // Generate ID for quick employee add
    const username = "EMP-" + Math.floor(1000 + Math.random() * 9000);
    const tempPass = "1234";
    const res = await DataLayer.createUser({ username, password: tempPass, name, role });
    if(res.success) return { success: true, username, tempPass };
    return res;
});

ipcMain.handle('delete-employee', async (e, id) => {
    await db('users').where('id', id).del();
    return { success: true };
});


// --- NETWORK & CONFIG ---
ipcMain.handle('get-network-config', () => DataLayer.getConfig());
ipcMain.handle('set-network-config', (e, cfg) => {
    DataLayer.saveConfig(cfg);
    app.relaunch();
    app.exit(0);
});

// --- CORE DATA: TABLES ---
ipcMain.handle('get-tables', async () => DataLayer.getTables());

ipcMain.handle('add-table', async (e, name) => {
    await db('tables').insert({ name, status: 'EMPTY' });
    return { success: true };
});

ipcMain.handle('delete-table', async (e, id) => {
    await db('tables').where('id', id).del();
    return { success: true };
});

ipcMain.handle('update-table', async (event, data) => {
    const res = await DataLayer.updateTable(data.tableId, data.status, data.orderId);
    // If we are Host, broadcast to clients
    if(localServerInstance && localServerInstance.io) {
        localServerInstance.io.emit('table-update', data);
    }
    return res;
});

// --- CORE DATA: PRODUCTS ---
ipcMain.handle('get-products', async () => DataLayer.getProducts());

ipcMain.handle('add-product', async (e, p) => {
    await db('products').insert(p); 
    return { success: true };
});

ipcMain.handle('delete-product', async (e, id) => {
    await db('products').where('id', id).del(); 
    return { success: true };
});

// --- CORE DATA: ORDERS ---
ipcMain.handle('create-order', async (event, orderData) => DataLayer.createOrder(orderData));

ipcMain.handle('get-table-order', async (event, orderId) => {
    try {
        const items = await db('order_items').where('order_id', orderId).select('*');
        const formattedItems = items.map(item => ({ ...item, isSynced: true }));
        return { success: true, items: formattedItems };
    } catch (e) { return { success: false, error: e.message }; }
});

// --- CORE DATA: EXPENSES ---
// --- CORE DATA: EXPENSES (Updated to accept Date) ---
ipcMain.handle('get-expenses', async (event, date) => {
    // Pass the date received from frontend to the DataLayer
    const rows = await DataLayer.getExpenses(date);
    // Wrap it in the object structure your frontend expects
    return { success: true, expenses: rows };
});

ipcMain.handle('add-expense', async (e, data) => DataLayer.addExpense(data));
ipcMain.handle('delete-expense', async (e, id) => DataLayer.deleteExpense(id));

// --- DASHBOARD REPORTING (Updated to accept Date) ---
// --- DASHBOARD REPORTING ---
ipcMain.handle('get-daily-report', async (event, date) => {
    // We pass 'date' to DataLayer so it filters for that specific day
    return await DataLayer.getDailyReport(date);
});
// --- HARDWARE: QR & PRINT ---
ipcMain.handle('generate-qr', async (event, { amount, orderId }) => {
    try {
        const qrData = await createQRCode(amount, orderId);
        return { success: true, imageUrl: qrData.image_url, qrId: qrData.id };
    } catch (err) { return { success: false, error: err.message }; }
});

ipcMain.handle('print-receipt', async (event, orderData) => {
    console.log("🖨️ Printing Receipt:", orderData.total);
    // Add real printing logic here later
    return { success: true };
});


// ==========================================
// 2. WINDOW & APP LIFECYCLE
// ==========================================

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200, 
    height: 800, 
    title: "Zenithics POS - Initializing...",
    webPreferences: { 
      preload: path.join(__dirname, 'preload.js'), 
      nodeIntegration: false, 
      contextIsolation: true 
    }
  });

  const startUrl = process.env.ELECTRON_START_URL || 'http://localhost:5173';
  mainWindow.loadURL(startUrl);
}

app.whenReady().then(async () => {
  console.log("🚀 Starting System...");
  
  // 1. Initialize Database Tables
  await DataLayer.initExpenses();
  await DataLayer.initUsers();
  await DataLayer.initProducts();
  await DataLayer.initOrders();

  // 2. Check Role & Start Services
  const config = DataLayer.getConfig();

  if (config.role === 'MASTER') {
      console.log("👑 ROLE: MASTER (Host)");
      localServerInstance = startLocalServer(3001);
      startSyncService(); 
      
      // Auto-Sync License if exists
      if (fs.existsSync(LICENSE_FILE)) {
          const data = JSON.parse(fs.readFileSync(LICENSE_FILE));
          serverApi.syncLicense(data.hotelId).catch(e => console.error("Sync Warn:", e.message));
      }
  } else {
      console.log(`🔗 ROLE: CLIENT -> ${config.masterIp}`);
  }

  // 3. Create Window
  createWindow();
});

app.on('window-all-closed', () => { 
  if (process.platform !== 'darwin') app.quit(); 
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
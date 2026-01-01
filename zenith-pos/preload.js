const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('posApi', {
  login: (pin) => ipcRenderer.invoke('login', pin),
  // Products
  getProducts: () => ipcRenderer.invoke('get-products'),
  addProduct: (product) => ipcRenderer.invoke('add-product', product),
  deleteProduct: (id) => ipcRenderer.invoke('delete-product', id),

  checkLicense: () => ipcRenderer.invoke('check-license'),
  activateApp: (creds) => ipcRenderer.invoke('activate-app', creds),

  // Tables
  getTables: () => ipcRenderer.invoke('get-tables'),
  updateTable: (data) => ipcRenderer.invoke('update-table', data),

  // Orders & Reports
  createOrder: (order) => ipcRenderer.invoke('create-order', order),
  getDailyReport: () => ipcRenderer.invoke('get-daily-report'),

  // Hardware
  generateQr: (total, orderId) => ipcRenderer.invoke('generate-qr', { amount: total, orderId }),
  printReceipt: (data) => ipcRenderer.invoke('print-receipt', data),

  // --- GENERIC INVOKE (Crucial for Add/Delete Tables) ---
  // This allows App.jsx to call window.posApi.invoke('add-table', ...)
  invoke: (channel, data) => ipcRenderer.invoke(channel, data)
});
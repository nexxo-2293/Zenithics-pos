const QRCode = require('qrcode');

// REPLACE THIS WITH YOUR REAL UPI ID
const MY_UPI_ID = "shivrajjagtap22093@okhdfcbank"; 
const MY_NAME = "Zenithics POS";

// 1. Generate a Static UPI QR Code
async function createQRCode(amountInRupees, orderId) {
  try {
    // The Standard UPI Link Format
    // pa = Payee Address (UPI ID)
    // pn = Payee Name
    // am = Amount
    // tr = Transaction Ref (Order ID)
    const upiLink = `upi://pay?pa=${MY_UPI_ID}&pn=${MY_NAME}&am=${amountInRupees}&cu=INR&tr=${orderId}`;

    // Convert this text link into a QR Image (Data URL)
    const qrImageUrl = await QRCode.toDataURL(upiLink);
    
    return { 
        image_url: qrImageUrl, 
        id: 'local_qr_' + orderId 
    };

  } catch (error) {
    console.error("QR Error:", error);
    throw error;
  }
}

// 2. Mock Status Check (Since we can't check real bank status without API)
async function checkPaymentStatus(qrId) {
    // In Personal Mode, the software CANNOT know if payment came.
    // We just return 'pending' and let the waiter click a button manually.
    return { paid: false };
}

module.exports = { createQRCode, checkPaymentStatus };
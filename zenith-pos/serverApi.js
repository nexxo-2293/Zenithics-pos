const axios = require('axios');

// POINT TO YOUR BACKEND
const API_BASE_URL = "http://localhost:8000/api";

const serverApi = {
  
  // 1. ACTIVATE LICENSE
  activateLicense: async (hotelId, password) => {
    try {
      console.log(`📡 Activation Request for: ${hotelId}`);
      
      const response = await axios.post(`${API_BASE_URL}/hotels/activate`, {
        licenseKey: hotelId,
        password: password
      });

      console.log("✅ Backend Response:", response.data); // Debug Log

      if (response.data.success) {
          return { 
              success: true, 
              hotelName: response.data.hotelName,
              managerId: response.data.managerId,
              managerPin: response.data.managerPin,
              // CRITICAL: Ensure these match the backend response exactly
              amcExpiry: response.data.amcExpiry, 
              amcStatus: response.data.amcStatus
          };
      } else {
          return { success: false, error: response.data.error };
      }

    } catch (error) {
      console.error("❌ Activation Error:", error.message);
      if (error.code === 'ECONNREFUSED') return { success: false, error: "Cannot connect to Server (Is Backend running?)" };
      if (error.response) return { success: false, error: error.response.data.error };
      return { success: false, error: error.message };
    }
  },

  // 2. SYNC LICENSE (For Lock Screen)
  syncLicense: async (licenseKey) => {
      try {
          const response = await axios.get(`${API_BASE_URL}/hotels/sync/${licenseKey}`);
          return response.data;
      } catch (error) {
          return { success: false, error: "Cannot reach Server." };
      }
  }
};

module.exports = serverApi;
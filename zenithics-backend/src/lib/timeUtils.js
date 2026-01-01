// lib/timeUtils.js
const moment = require('moment-timezone');

const TIMEZONE = "Asia/Kolkata";

const TimeUtils = {
    // Returns the exact timestamp of 12:00 AM IST Today (in UTC format for Prisma)
    getStartOfTodayIST: () => {
        // 1. Get current time in India
        const nowIST = moment().tz(TIMEZONE);
        
        // 2. Reset to Start of Day (00:00:00)
        nowIST.startOf('day'); 
        
        // 3. Convert to Javascript Date Object (UTC) for Database Query
        return nowIST.toDate();
    },

    // Returns the current time in IST (useful for 'last synced' display)
    getCurrentTimeIST: () => {
        return moment().tz(TIMEZONE).format();
    }
};

module.exports = TimeUtils;
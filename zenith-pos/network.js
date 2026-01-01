const dgram = require('dgram');
const ip = require('ip');
const EventEmitter = require('events');

class NetworkManager extends EventEmitter {
  constructor() {
    super();
    this.socket = dgram.createSocket('udp4');
    this.myIp = ip.address();
    this.BROADCAST_PORT = 41234;
    this.hostIp = null;
    this.isHost = false;
    this.isBound = false; // <--- NEW SAFETY FLAG
  }

  autoDetect() {
    if (this.isBound) return; // Stop if already running

    console.log("🔍 Scanning network for existing Host...");

    // 1. Handle Errors (Prevent Crashing)
    this.socket.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.log("⚠️ Port 41234 in use. Assuming another instance is running.");
      } else {
        console.log(`⚠️ Network Error: ${err.message}`);
      }
    });

    // 2. Bind safely
    try {
      this.socket.bind(this.BROADCAST_PORT, () => {
        this.socket.setBroadcast(true);
        this.isBound = true; // Mark as bound
      });
    } catch (e) {
      console.log("⚠️ Could not bind socket (Already bound?)");
    }

    // 3. Listen for Beacons
    this.socket.on('message', (msg, rinfo) => {
      try {
        const data = JSON.parse(msg.toString());
        if (data.type === 'ZENITH_BEACON' && data.ip !== this.myIp) {
          if (!this.hostIp) {
            this.hostIp = data.ip;
            console.log(`✅ FOUND EXISTING HOST: ${this.hostIp}`);
            this.emit('host-found', this.hostIp);
          }
        }
      } catch (e) { /* Ignore junk */ }
    });

    // 4. Leader Election Timer
    setTimeout(() => {
      if (!this.hostIp && !this.isHost) {
        this.becomeHost();
      }
    }, 3000);
  }

  becomeHost() {
    this.isHost = true;
    this.hostIp = this.myIp;
    console.log("👑 No Host found. I am promoting myself to HOST.");
    this.emit('promoted-to-host');

    // Start Broadcasting
    setInterval(() => {
      try {
        const message = JSON.stringify({ type: 'ZENITH_BEACON', ip: this.myIp });
        this.socket.send(message, 0, message.length, this.BROADCAST_PORT, '255.255.255.255');
      } catch (e) {
        // Ignore send errors on shutdown
      }
    }, 2000);
  }

  // <--- NEW CLEANUP FUNCTION
  close() {
    try {
      this.socket.close();
      this.isBound = false;
      console.log("🛑 Network Socket Closed.");
    } catch(e) { /* Already closed */ }
  }
}

module.exports = new NetworkManager();
import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth';
import hotelRoutes from './routes/hotels';
import adminRoutes from './routes/admin';
import requestRoutes from './routes/requests';
import libraryRoutes from './routes/Library';



const app = express();
const PORT = 8000;

// Middleware
app.use(cors()); // Allow Frontend to connect
app.use(express.json()); // Parse JSON bodies

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/hotels', hotelRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/library', libraryRoutes);

// Health Check
app.get('/', (req, res) => {
  res.send('Zenithics Backend is Running! 🚀');
});

// Start Server
app.listen(PORT, () => {
  console.log(`✅ Server running on http://localhost:${PORT}`);
});
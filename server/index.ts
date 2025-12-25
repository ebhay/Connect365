// Load environment variables FIRST, before any other imports
import dotenv from 'dotenv';
import path from 'path';

// Load .env file from project root
const envPath = path.resolve(process.cwd(), '.env');
dotenv.config({ path: envPath });

// Log environment variable status (for debugging)
if (process.env.MONGODB_URI) {
  console.log('✅ Environment variables loaded from .env file');
} else {
  console.warn('⚠️  MONGODB_URI not found. Make sure .env file exists in project root.');
}

import express from 'express';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import { connectDB } from './utils/db';
import { socketAuth } from './middleware/socketAuth';
import { setupSocketHandlers } from './socket/handlers';

// Import routes
import authRoutes from './routes/auth';
import groupRoutes from './routes/groups';
import chatRoutes from './routes/chat';
import locationRoutes from './routes/location';
import placesRoutes from './routes/places';

const app = express();
const httpServer = createServer(app);
const PORT = process.env.PORT || 3001;

// CORS configuration - Allow frontend origin
const FRONTEND_URL = process.env.NEXT_PUBLIC_FRONTEND_URL || 'http://localhost:3000';
const BACKEND_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:3001';

console.log(`🌐 Frontend URL: ${FRONTEND_URL}`);
console.log(`🔌 Backend URL: ${BACKEND_URL}`);

// CORS configuration for Socket.IO
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: FRONTEND_URL,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// Middleware - CORS for REST API
app.use(cors({
  origin: FRONTEND_URL,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json());

// Socket.IO authentication middleware
io.use(socketAuth);

// Setup socket handlers
setupSocketHandlers(io);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/location', locationRoutes);
app.use('/api/places', placesRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Connect to MongoDB and start server
connectDB().then(() => {
  httpServer.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`📡 Socket.IO server ready`);
  });
});

export { io };


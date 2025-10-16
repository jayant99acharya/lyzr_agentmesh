import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import dotenv from 'dotenv';
import { createServer } from 'http';
import { Server } from 'socket.io';

import { logger } from './utils/logger';
import { errorHandler } from './middleware/errorHandler';
import { rateLimiter } from './middleware/rateLimiter';
import { AgentMeshCore } from './core/AgentMeshCore';
import { DatabaseManager } from './services/DatabaseManager';
import { RedisManager } from './services/RedisManager';

// Routes
import agentRoutes from './routes/agents';
import knowledgeRoutes from './routes/knowledge';
import queryRoutes from './routes/query';
import governanceRoutes from './routes/governance';
import analyticsRoutes from './routes/analytics';

// Load environment variables
dotenv.config();

const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 5000;

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:3000",
  credentials: true
}));
app.use(compression());
app.use(morgan('combined', { stream: { write: (message) => logger.info(message.trim()) } }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiting
app.use(rateLimiter);

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0'
  });
});

// API Routes
app.use('/api/agents', agentRoutes);
app.use('/api/knowledge', knowledgeRoutes);
app.use('/api/query', queryRoutes);
app.use('/api/governance', governanceRoutes);
app.use('/api/analytics', analyticsRoutes);

// Error handling middleware
app.use(errorHandler);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Route not found',
    path: req.originalUrl
  });
});

// Initialize AgentMesh Core
let agentMeshCore: AgentMeshCore;

async function initializeServices() {
  try {
    logger.info('Initializing AgentMesh services...');
    
    // Initialize database connections
    await DatabaseManager.initialize();
    await RedisManager.initialize();
    
    // Initialize AgentMesh Core
    agentMeshCore = new AgentMeshCore();
    await agentMeshCore.initialize();
    
    // Make core available globally
    app.locals.agentMeshCore = agentMeshCore;
    
    logger.info('AgentMesh services initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize AgentMesh services:', error);
    process.exit(1);
  }
}

// Socket.IO for real-time updates
io.on('connection', (socket) => {
  logger.info(`Client connected: ${socket.id}`);
  
  socket.on('subscribe-agent', (agentId: string) => {
    socket.join(`agent-${agentId}`);
    logger.info(`Client ${socket.id} subscribed to agent ${agentId}`);
  });
  
  socket.on('subscribe-knowledge', (filters: any) => {
    socket.join('knowledge-updates');
    logger.info(`Client ${socket.id} subscribed to knowledge updates`);
  });
  
  socket.on('disconnect', () => {
    logger.info(`Client disconnected: ${socket.id}`);
  });
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully...');
  
  server.close(() => {
    logger.info('HTTP server closed');
  });
  
  if (agentMeshCore) {
    await agentMeshCore.shutdown();
  }
  
  await DatabaseManager.close();
  await RedisManager.close();
  
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down gracefully...');
  
  server.close(() => {
    logger.info('HTTP server closed');
  });
  
  if (agentMeshCore) {
    await agentMeshCore.shutdown();
  }
  
  await DatabaseManager.close();
  await RedisManager.close();
  
  process.exit(0);
});

// Start server
async function startServer() {
  await initializeServices();
  
  server.listen(PORT, () => {
    logger.info(`AgentMesh server running on port ${PORT}`);
    logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
  });
}

startServer().catch((error) => {
  logger.error('Failed to start server:', error);
  process.exit(1);
});

export { app, io };
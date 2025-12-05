import express from "express";
import { createServer } from "http";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import dotenv from "dotenv";
import morgan from "morgan";
import helmet from "helmet";
import cors from "cors";
import compression from "compression";
import rateLimit from "express-rate-limit";
import { Server } from "socket.io";
import { networkInterfaces } from "os";

// Import middleware
import requestIdMiddleware from "./middleware/requestId.js";
import requestLogger from "./middleware/requestLogger.js";

// Import routes
import authRoutes from "../routes/auth.js";
import foodRoutes from "../routes/foods.js";
import messageRoutes from "../routes/messages.js";
import notificationRoutes from "../routes/notifications.js";
import eventsRoutes from "../routes/events.js";

// Import utils
import Logger from "./utils/logger.js";

// Create logger
const appLogger = new Logger('app');

// Get __dirname equivalent in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables
dotenv.config({ path: join(process.cwd(), '.env') });

// Create Express app
const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 8080;

// Create HTTP server
const server = createServer(app);

// Initialize Socket.IO
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(requestIdMiddleware);
app.use(requestLogger);
app.use(morgan('combined', { stream: { write: (message) => appLogger.info(message.trim()) } }));
// Configure helmet with more permissive CSP for development
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://cdnjs.cloudflare.com", "https://unpkg.com"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://cdn.socket.io", "https://unpkg.com", "https://maps.googleapis.com"],
      scriptSrcAttr: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https://*", "*"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "https://cdnjs.cloudflare.com", "data:"],
      connectSrc: ["'self'", "https://*", "ws://localhost:8080", "wss://localhost:8080"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
      childSrc: ["'self'"],
      frameAncestors: ["'none'"],
      formAction: ["'self'"],
      baseUri: ["'self'"],
      upgradeInsecureRequests: [],
    },
  },
}));
app.use(cors({
  origin: true,
  credentials: true
}));
app.use(compression());

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500, // Increased limit to 500 requests per windowMs for development
  message: {
    error: "Too many requests",
    message: "Too many requests from this IP, please try again later"
  },
  standardHeaders: true,
  legacyHeaders: false
});
app.use(limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve static files from the public directory
app.use(express.static(join(__dirname, '..', 'public')));
// Serve static files from the uploads directory
app.use('/uploads', express.static(join(__dirname, '..', 'uploads')));

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({ status: "OK", timestamp: new Date().toISOString() });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/foods", foodRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/events", eventsRoutes);

// Socket.IO connection handling
io.on("connection", (socket) => {
  appLogger.info(`🔌 User connected: ${socket.id}`);
  
  socket.on("disconnect", () => {
    appLogger.info(`🔌 User disconnected: ${socket.id}`);
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  appLogger.error("❌ Unhandled error", { 
    error: err.message, 
    stack: err.stack,
    url: req.url,
    method: req.method,
    requestId: req.requestId 
  });
  
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: "Invalid JSON in request body" });
  }
  
  res.status(500).json({ error: "Internal server error" });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

// Start server
server.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 FoodRescue backend running on port ${PORT}`);
  console.log(`📝 Accessible from:`);
  console.log(`   • This computer: http://localhost:${PORT}`);
  console.log(`   • Mobile devices on the same network: http://${getLocalIP()}:${PORT}`);
  
  // Log important environment info
  appLogger.info(`🚀 Server started on port ${PORT}`, {
    nodeVersion: process.version,
    environment: process.env.NODE_ENV || 'development',
    platform: process.platform
  });
});

// Helper function to get local IP
function getLocalIP() {
  const interfaces = networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

export { app, server, io };
// Minimal server to test basic functionality
import express from "express";
import { createServer } from "http";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import dotenv from "dotenv";

// Get __dirname equivalent in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables
dotenv.config({ path: join(process.cwd(), '.env') });

// Create Express app
const app = express();
const PORT = process.env.PORT || 8080;

// Create HTTP server
const server = createServer(app);

// Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve static files from the public directory
app.use(express.static(join(__dirname, 'public')));

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({ status: "OK", timestamp: new Date().toISOString() });
});

// Simple test endpoint
app.get("/", (req, res) => {
  res.json({ message: "Minimal server is working!" });
});

// Start server
server.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Minimal server running on port ${PORT}`);
  console.log(`📝 Accessible from:`);
  console.log(`   • This computer: http://localhost:${PORT}`);
});
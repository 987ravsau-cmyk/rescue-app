import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Create logs directory if it doesn't exist
const logsDir = path.join(__dirname, '..', '..', 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

// Log levels
const LOG_LEVELS = {
  ERROR: 0,
  WARN: 1,
  INFO: 2,
  DEBUG: 3
};

// Get current log level from environment or default to INFO
const currentLogLevel = LOG_LEVELS[process.env.LOG_LEVEL] || LOG_LEVELS.INFO;

class Logger {
  constructor(serviceName) {
    this.serviceName = serviceName;
    this.logFilePath = path.join(logsDir, `${serviceName}.log`);
  }
  
  // Write log to file
  writeLog(level, message, meta = {}) {
    // Skip if current log level is lower than message level
    if (LOG_LEVELS[level] > currentLogLevel) {
      return;
    }
    
    const timestamp = new Date().toISOString();
    const logEntry = {
      timestamp,
      level,
      service: this.serviceName,
      message,
      meta,
      // Add request ID if available (for request tracking)
      requestId: meta.requestId || null
    };
    
    // Format log entry
    const logLine = `${timestamp} [${level}] [${this.serviceName}] ${message} ${Object.keys(meta).length ? JSON.stringify(meta) : ''}\n`;
    
    // Write to file
    try {
      fs.appendFileSync(this.logFilePath, logLine);
    } catch (err) {
      console.error('Failed to write to log file:', err);
    }
    
    // Also output to console based on level
    switch (level) {
      case 'ERROR':
        console.error(`[${this.serviceName}] ${message}`, meta);
        break;
      case 'WARN':
        console.warn(`[${this.serviceName}] ${message}`, meta);
        break;
      case 'INFO':
        console.info(`[${this.serviceName}] ${message}`, meta);
        break;
      case 'DEBUG':
        if (currentLogLevel >= LOG_LEVELS.DEBUG) {
          console.debug(`[${this.serviceName}] ${message}`, meta);
        }
        break;
    }
  }
  
  error(message, meta = {}) {
    this.writeLog('ERROR', message, meta);
  }
  
  warn(message, meta = {}) {
    this.writeLog('WARN', message, meta);
  }
  
  info(message, meta = {}) {
    this.writeLog('INFO', message, meta);
  }
  
  debug(message, meta = {}) {
    this.writeLog('DEBUG', message, meta);
  }
  
  // Log HTTP requests
  logRequest(req, res, duration) {
    const meta = {
      method: req.method,
      url: req.url,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      requestId: req.requestId
    };
    
    if (res.statusCode >= 500) {
      this.error(`HTTP ${req.method} ${req.url} ${res.statusCode}`, meta);
    } else if (res.statusCode >= 400) {
      this.warn(`HTTP ${req.method} ${req.url} ${res.statusCode}`, meta);
    } else {
      this.info(`HTTP ${req.method} ${req.url} ${res.statusCode}`, meta);
    }
  }
  
  // Log database operations
  logDBOperation(operation, table, duration, error = null) {
    const meta = {
      operation,
      table,
      duration: `${duration}ms`
    };
    
    if (error) {
      this.error(`DB ${operation} on ${table} failed`, { ...meta, error: error.message });
    } else {
      this.debug(`DB ${operation} on ${table} completed`, meta);
    }
  }
}

// Create a global logger instance for the application
export const appLogger = new Logger('foodrescue');

// Middleware to add request ID to each request
export const requestIdMiddleware = (req, res, next) => {
  // Generate a simple request ID (in production, you might want to use a more robust method)
  req.requestId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
  next();
};

// Middleware to log HTTP requests
export const requestLogger = (req, res, next) => {
  const start = Date.now();
  
  // Log the incoming request
  appLogger.info(`Incoming ${req.method} request to ${req.url}`, {
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    requestId: req.requestId
  });
  
  // Log the response when it's finished
  res.on('finish', () => {
    const duration = Date.now() - start;
    appLogger.logRequest(req, res, duration);
  });
  
  next();
};

export default Logger;
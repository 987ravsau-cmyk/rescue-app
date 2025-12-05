import Logger from "../utils/logger.js";

const errorLogger = new Logger('error-handler');

// Error handling middleware
const errorHandler = (err, req, res, next) => {
  // Log the error with context
  errorLogger.error('Unhandled error', {
    error: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
    requestId: req.requestId,
    userAgent: req.get('User-Agent'),
    ip: req.ip
  });
  
  // Determine the response based on environment
  const isProduction = process.env.NODE_ENV === 'production';
  
  // Default error response
  const response = {
    ok: false,
    error: 'Internal server error',
    // In development, provide more details
    ...(isProduction ? {} : {
      message: err.message,
      stack: err.stack
    })
  };
  
  // Set the status code
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json(response);
};

// Custom error classes for different error types
export class APIError extends Error {
  constructor(message, statusCode = 500, isOperational = true) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends APIError {
  constructor(message, details = []) {
    super(message, 400);
    this.details = details;
  }
}

export class AuthenticationError extends APIError {
  constructor(message = 'Authentication required') {
    super(message, 401);
  }
}

export class AuthorizationError extends APIError {
  constructor(message = 'Access denied') {
    super(message, 403);
  }
}

export class NotFoundError extends APIError {
  constructor(message = 'Resource not found') {
    super(message, 404);
  }
}

// Async error wrapper for route handlers
export const catchAsync = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// 404 handler
export const notFoundHandler = (req, res, next) => {
  const error = new NotFoundError(`Route ${req.originalUrl} not found`);
  errorLogger.warn('404 Not Found', {
    url: req.originalUrl,
    method: req.method,
    requestId: req.requestId
  });
  next(error);
};

export default errorHandler;
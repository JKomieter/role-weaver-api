import { Request, Response, NextFunction } from 'express';
import logger from '../config/logger';
import envConfig from '../config/envConfig';

// Custom error classes for different error types
export class AppError extends Error {
  statusCode: number;
  isOperational: boolean;
  
  constructor(message: string, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true; // Operational errors are expected errors
    
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 400); // Bad Request
  }
}

export class AuthorizationError extends AppError {
  constructor(message: string) {
    super(message, 403); // Forbidden
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(message, 404); // Not Found
  }
}

export class QueryError extends AppError {
  originalError?: any;
  
  constructor(message: string, originalError?: any) {
    super(message, 400); // Bad Request for most query errors
    this.originalError = originalError;
  }
}

export class OpenAIError extends AppError {
  originalError?: any;
  constructor(message: string, originalError?: any) {
    super(message, 502); // Bad Gateway for OpenAI errors
    this.originalError = originalError;
  }
}

export default function errorHandler(error: Error, req: Request, res: Response, next: NextFunction) {
  const isAppError = error instanceof AppError;
  const statusCode = isAppError ? (error as AppError).statusCode : 500;
  
  // Log error details
  logger.error(`Error occurred: ${error.message}`, {
    name: error.name,
    stack: error.stack,
    requestId: req.headers['x-request-id'],
    method: req.method,
    url: req.url,
    statusCode: statusCode,
    isOperational: isAppError ? (error as AppError).isOperational : false
  });

  // Only include stack traces in development environment
  const isDevEnvironment = envConfig.nodeEnv === 'development';
  
  res.status(statusCode).json({
    success: false,
    error: {
      message: error.message,
      name: error.name,
      ...(isDevEnvironment && { 
        name: error.name,
        stack: error.stack, 
        errorType: error.constructor.name,
      }),
    }
  });
  
  // If this is not an operational error (i.e., an unexpected programming error)
  // we might want to do something more drastic like crash the process
  if (!isAppError && !isDevEnvironment) {
    // In production, for unexpected errors, you might want to:
    // 1. Log to a monitoring service
    // 2. Restart the process via PM2, Docker, etc.
    // process.exit(1); // Uncomment if you want to crash and restart
  }
}
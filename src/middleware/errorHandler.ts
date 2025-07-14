import { Request, Response, NextFunction } from 'express';
import logger from '../config/logger';
import envConfig from '../config/envConfig';
import * as Sentry from '@sentry/node';

// Custom error classes for different error types
export class AppError extends Error {
  statusCode: number;
  isOperational: boolean;
  originalError?: any;

  constructor(message: string, originalError?: any) {
    super(message);
    this.statusCode = 500; // Default to Internal Server Error
    this.isOperational = true; // Operational errors are expected errors
    this.originalError = originalError; // You can set this if you have an original error

    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  originalError?: any;
  constructor(message: string, originalError?: any) {
    super(message, 400); // Bad Request
    this.originalError = originalError; // You can set this if you have an original error
    this.statusCode = 400; // Bad Request
  }
}

export class AuthorizationError extends AppError {
  originalError?: any;
  constructor(message: string, originalError?: any) {
    super(message, 403); // Forbidden
    this.originalError = originalError; // You can set this if you have an original error
    this.statusCode = 403; // Forbidden
  }
}

export class NotFoundError extends AppError {
  originalError?: any;
  constructor(message: string, originalError?: any) {
    super(message, 404); // Not Found
    this.originalError = originalError; // You can set this if you have an original error
    this.statusCode = 404; // Not Found
  }
}

export class QueryError extends AppError {
  originalError?: any;

  constructor(message: string, originalError?: any) {
    super(message, 400); // Bad Request for query errors
    this.originalError = originalError;
    this.statusCode = 400; // Bad Request
  }
}

export class OpenAIError extends AppError {
  originalError?: any;
  constructor(message: string, originalError?: any) {
    super(message, 502); // Bad Gateway for OpenAI errors
    this.originalError = originalError;
    this.statusCode = 502; // Bad Gateway
  }
}

export class RevenueCatError extends AppError {
  originalError?: any;
  constructor(message: string, originalError?: any) {
    super(message, 502); // Bad Gateway for RevenueCat errors
    this.originalError = originalError;
    this.statusCode = 502; // Bad Gateway
  }
}

export class PineconeError extends AppError {
  originalError?: any;
  constructor(message: string, originalError?: any) {
    super(message, 502); // Bad Gateway for Pinecone errors
    this.originalError = originalError;
    this.statusCode = 502; // Bad Gateway
  }
}

export default function errorHandler(error: any, req: Request, res: Response, next: NextFunction) {
  const isAppError = error instanceof AppError;
  const statusCode = isAppError ? error.statusCode : 500;
  const isDevEnvironment = envConfig.nodeEnv === 'development';

  // Extract database error details if present
  const dbErrorDetails = isAppError && error.originalError ? {
    message: error.originalError.message,
    code: error.originalError.code,
    hint: error.originalError.hint,
    details: error.originalError.details,
  } : null;

  // Log error details
  logger.error(`Error occurred: ${JSON.stringify(error, null, 2)}`, {
    name: error.name,
    stack: error.stack,
    requestId: req.headers['x-request-id'],
    method: req.method,
    url: req.url,
    statusCode,
    isOperational: isAppError ? error.isOperational : false,
    ...(dbErrorDetails && isDevEnvironment && { dbError: dbErrorDetails }),
  });

  // Only include stack traces and DB error details in development

  res.status(statusCode).json({
    success: false,
    error: error.message,
    ...(isDevEnvironment && {
      message: error.message,
      name: error.name,
      stack: error.stack,
      errorType: error.constructor?.name,
      ...(dbErrorDetails && { dbError: dbErrorDetails }),
    }),

  });

  // If Sentry is configured, capture the error
  Sentry.captureException(error);

  // Optionally handle non-operational errors in production
  if (!isAppError && !isDevEnvironment) {
    // process.exit(1);
  }
}
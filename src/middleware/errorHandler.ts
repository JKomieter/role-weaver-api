import { Request, Response, NextFunction } from 'express';
import { config } from 'dotenv';
import logger from '../config/logger';
import envConfig from '../config/envConfig';
import { Pinecone } from '@pinecone-database/pinecone';
config();

export class BaseError extends Error {
    name: string;
    originalError?: Error;
    constructor(message: string, originalError?: Error) {
        super(message)
        this.name = this.constructor.name;
        this.originalError = originalError

        Object.setPrototypeOf(this, new.target.prototype); // restore prototype chain
        if (Error.captureStackTrace) {
            Error.captureStackTrace(this, this.constructor);
        }
    }
}
export class QueryError extends BaseError {
    constructor(message: string, originalError?: Error) {
        super(message, originalError);
        this.name = 'QueryError';
    }
}
export class ValidationError extends BaseError {
    context: Record<string, any>;
    constructor(message: string, originalError?: Error, context: Record<string, any> = {}) {
        super(message, originalError);
        this.name = 'ValidationError';
        this.context = context;
    }
}
export class AuthenticationError extends BaseError {
    constructor(message: string, originalError?: Error) {
        super(message, originalError);
        this.name = 'AuthenticationError';
    }
}
export class AuthorizationError extends BaseError {
    constructor(message: string, originalError?: Error) {
        super(message, originalError);
        this.name = 'AuthorizationError';
    }
}
export class NotFoundError extends BaseError {
    constructor(message: string, originalError?: Error) {
        super(message, originalError);
        this.name = 'NotFoundError';
    }
}
export class InternalServerError extends BaseError {
    constructor(message: string, originalError?: Error) {
        super(message, originalError);
        this.name = 'InternalServerError';
    }
}
export class RedisError extends BaseError {
    constructor(message: string, originalError?: Error) {
        super(message, originalError);
        this.name = 'RedisError';
    }
}

export class DatabaseConnectionError extends BaseError {
    constructor(message: string, originalError?: Error) {
        super(message, originalError);
        this.name = 'DatabaseConnectionError';
    }
}
export class RateLimitExceededError extends BaseError {
    constructor(message: string, originalError?: Error) {
        super(message, originalError);
        this.name = 'RateLimitExceededError';
    }
}
export class PublishError extends BaseError {
    queue?: string;
    constructor(message: string, queue?: string, originalError?: Error) {
        super(message, originalError);
        this.name = 'PublishError';
        this.queue = queue;
    }
}
export class PineconeError extends BaseError {
    constructor(message: string, originalError?: Error) {
        super(message, originalError);
        this.name = 'PineconeError';
    }
}

export class GeminiError extends BaseError {
    constructor(message: string, originalError?: Error) {
        super(message, originalError);
        this.name = 'GeminiError';
    }
}

/**
 * This function maps error names to HTTP status codes.
 * @param name - The name of the error class
 * @returns 
 */
function getStatusCode(name: string) {
    switch (name) {
        case 'QueryError':
        case 'ValidationError':
            return 400; // Bad Request
        case 'AuthenticationError':
            return 401; // Unauthorized
        case 'AuthorizationError':
            return 403; // Forbidden
        case 'NotFoundError':
            return 404; // Not Found
        case 'InternalServerError':
            return 500; // Internal Server Error
        case 'RedisError':
            return 502; // Bad Gateway
        case 'CalculationError':
            return 422; // Unprocessable Entity
        case 'DatabaseConnectionError':
            return 503; // Service Unavailable
        case 'RateLimitExceededError':
            return 429; // Too Many Requests
        case 'PublishError':
            return 503; // Service Unavailable
        case 'PineconeError':
            return 503; // Service Unavailable
        case 'GeminiError':
            return 503; // Service Unavailable
        default:
            return 500; // Default to Internal Server Error
    }
}


export default function errorHandler(error: Error, req: Request, res: Response, next: NextFunction, status = 500) {
    logger.error(`Error occurred: ${error.message}`, {
        name: error.name,
        stack: error.stack,
        originalError: error instanceof BaseError ? error.originalError : undefined,
        requestId: req.headers['x-request-id'],
        method: req.method,
        url: req.url,
        statusCode: status
    });

    const statusCode = getStatusCode(error.name);
    const isDevEnvironment = envConfig.nodeEnv === 'development';
    res.status(statusCode).json({
        success: false,
        error: {
            message: error.message,
            name: error.name,
            ...{ isDevEnvironment, stack: isDevEnvironment && error.stack },
            ...(error instanceof ValidationError && { context: error.context }),
        }
    });
}
import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

export interface ApiError extends Error {
  statusCode?: number;
  code?: string;
  details?: any;
}

export class AppError extends Error implements ApiError {
  public statusCode: number;
  public code: string;
  public details?: any;
  public isOperational: boolean;

  constructor(message: string, statusCode: number = 500, code: string = 'INTERNAL_ERROR', details?: any) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

export const errorHandler = (
  error: ApiError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  let statusCode = error.statusCode || 500;
  let message = error.message || 'Internal Server Error';
  let code = error.code || 'INTERNAL_ERROR';
  let details = error.details;

  // Handle specific error types
  if (error.name === 'ValidationError') {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Validation failed';
    details = error.details || error.message;
  } else if (error.name === 'CastError') {
    statusCode = 400;
    code = 'INVALID_ID';
    message = 'Invalid ID format';
  } else if (error.name === 'MongoError' || error.name === 'MongoServerError') {
    statusCode = 500;
    code = 'DATABASE_ERROR';
    message = 'Database operation failed';
    details = process.env.NODE_ENV === 'development' ? error.message : undefined;
  } else if (error.name === 'JsonWebTokenError') {
    statusCode = 401;
    code = 'INVALID_TOKEN';
    message = 'Invalid authentication token';
  } else if (error.name === 'TokenExpiredError') {
    statusCode = 401;
    code = 'TOKEN_EXPIRED';
    message = 'Authentication token expired';
  } else if (error.name === 'Neo4jError') {
    statusCode = 500;
    code = 'GRAPH_DATABASE_ERROR';
    message = 'Graph database operation failed';
    details = process.env.NODE_ENV === 'development' ? error.message : undefined;
  }

  // Log error
  const errorLog = {
    message: error.message,
    stack: error.stack,
    statusCode,
    code,
    details,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    timestamp: new Date().toISOString()
  };

  if (statusCode >= 500) {
    logger.error('Server Error:', errorLog);
  } else {
    logger.warn('Client Error:', errorLog);
  }

  // Send error response
  const errorResponse = {
    success: false,
    error: {
      code,
      message,
      ...(details && { details }),
      ...(process.env.NODE_ENV === 'development' && { stack: error.stack })
    },
    metadata: {
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'unknown',
      version: process.env.npm_package_version || '1.0.0'
    }
  };

  res.status(statusCode).json(errorResponse);
};

export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

export const notFoundHandler = (req: Request, res: Response, next: NextFunction): void => {
  const error = new AppError(`Route ${req.originalUrl} not found`, 404, 'ROUTE_NOT_FOUND');
  next(error);
};

export const validationErrorHandler = (errors: any[]): AppError => {
  const details = errors.map(error => ({
    field: error.path || error.field,
    message: error.message,
    value: error.value
  }));

  return new AppError(
    'Validation failed',
    400,
    'VALIDATION_ERROR',
    details
  );
};

export const createError = (
  message: string,
  statusCode: number = 500,
  code: string = 'INTERNAL_ERROR',
  details?: any
): AppError => {
  return new AppError(message, statusCode, code, details);
};

// Common error creators
export const BadRequestError = (message: string, details?: any): AppError => {
  return new AppError(message, 400, 'BAD_REQUEST', details);
};

export const UnauthorizedError = (message: string = 'Unauthorized', details?: any): AppError => {
  return new AppError(message, 401, 'UNAUTHORIZED', details);
};

export const ForbiddenError = (message: string = 'Forbidden', details?: any): AppError => {
  return new AppError(message, 403, 'FORBIDDEN', details);
};

export const NotFoundError = (message: string, details?: any): AppError => {
  return new AppError(message, 404, 'NOT_FOUND', details);
};

export const ConflictError = (message: string, details?: any): AppError => {
  return new AppError(message, 409, 'CONFLICT', details);
};

export const InternalServerError = (message: string = 'Internal Server Error', details?: any): AppError => {
  return new AppError(message, 500, 'INTERNAL_ERROR', details);
};

export const ServiceUnavailableError = (message: string = 'Service Unavailable', details?: any): AppError => {
  return new AppError(message, 503, 'SERVICE_UNAVAILABLE', details);
};
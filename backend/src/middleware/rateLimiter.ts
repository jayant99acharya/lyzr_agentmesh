import { Request, Response, NextFunction } from 'express';
import { RateLimiterRedis } from 'rate-limiter-flexible';
import { RedisManager } from '../services/RedisManager';
import { logger } from '../utils/logger';
import { AppError } from './errorHandler';

// Rate limiter configurations
const rateLimiterConfigs = {
  general: {
    keyPrefix: 'rl_general',
    points: 100, // Number of requests
    duration: 60, // Per 60 seconds
    blockDuration: 60, // Block for 60 seconds if limit exceeded
  },
  auth: {
    keyPrefix: 'rl_auth',
    points: 5, // Number of requests
    duration: 60, // Per 60 seconds
    blockDuration: 300, // Block for 5 minutes if limit exceeded
  },
  knowledge: {
    keyPrefix: 'rl_knowledge',
    points: 50, // Number of requests
    duration: 60, // Per 60 seconds
    blockDuration: 120, // Block for 2 minutes if limit exceeded
  },
  query: {
    keyPrefix: 'rl_query',
    points: 30, // Number of requests
    duration: 60, // Per 60 seconds
    blockDuration: 60, // Block for 1 minute if limit exceeded
  },
  agent: {
    keyPrefix: 'rl_agent',
    points: 20, // Number of requests
    duration: 60, // Per 60 seconds
    blockDuration: 120, // Block for 2 minutes if limit exceeded
  }
};

class RateLimiterManager {
  private limiters: Map<string, RateLimiterRedis> = new Map();

  constructor() {
    this.initializeLimiters();
  }

  private initializeLimiters(): void {
    try {
      const redisClient = RedisManager.getClient();

      Object.entries(rateLimiterConfigs).forEach(([name, config]) => {
        const limiter = new RateLimiterRedis({
          storeClient: redisClient,
          keyPrefix: config.keyPrefix,
          points: config.points,
          duration: config.duration,
          blockDuration: config.blockDuration,
          execEvenly: true, // Spread requests evenly across duration
        });

        this.limiters.set(name, limiter);
      });

      logger.info('Rate limiters initialized');
    } catch (error) {
      logger.error('Failed to initialize rate limiters:', error);
      // Fallback to in-memory rate limiting if Redis is not available
      this.initializeFallbackLimiters();
    }
  }

  private initializeFallbackLimiters(): void {
    const { RateLimiterMemory } = require('rate-limiter-flexible');
    
    Object.entries(rateLimiterConfigs).forEach(([name, config]) => {
      const limiter = new RateLimiterMemory({
        points: config.points,
        duration: config.duration,
        blockDuration: config.blockDuration,
        execEvenly: true,
      });

      this.limiters.set(name, limiter as any);
    });

    logger.warn('Using fallback in-memory rate limiters');
  }

  getLimiter(type: string): RateLimiterRedis | undefined {
    return this.limiters.get(type);
  }

  async checkLimit(
    type: string,
    key: string,
    points: number = 1
  ): Promise<{
    allowed: boolean;
    totalHits: number;
    remainingPoints: number;
    msBeforeNext: number;
    resetTime: Date;
  }> {
    const limiter = this.getLimiter(type);
    
    if (!limiter) {
      // If no limiter found, allow the request
      return {
        allowed: true,
        totalHits: 0,
        remainingPoints: Infinity,
        msBeforeNext: 0,
        resetTime: new Date()
      };
    }

    try {
      const result = await limiter.consume(key, points);
      
      return {
        allowed: true,
        totalHits: (result as any).totalHits || 0,
        remainingPoints: result.remainingPoints || 0,
        msBeforeNext: result.msBeforeNext || 0,
        resetTime: new Date(Date.now() + (result.msBeforeNext || 0))
      };
    } catch (rejRes: any) {
      return {
        allowed: false,
        totalHits: rejRes.totalHits || 0,
        remainingPoints: 0,
        msBeforeNext: rejRes.msBeforeNext || 0,
        resetTime: new Date(Date.now() + (rejRes.msBeforeNext || 0))
      };
    }
  }
}

// Global rate limiter manager instance
const rateLimiterManager = new RateLimiterManager();

// Middleware factory function
export const createRateLimiter = (type: string = 'general', customPoints?: number) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Generate key based on IP and optionally user ID
      const userId = (req as any).user?.id;
      const key = userId ? `user_${userId}` : `ip_${req.ip}`;
      
      const points = customPoints || 1;
      const result = await rateLimiterManager.checkLimit(type, key, points);

      // Add rate limit headers
      res.set({
        'X-RateLimit-Limit': rateLimiterConfigs[type as keyof typeof rateLimiterConfigs]?.points.toString() || '100',
        'X-RateLimit-Remaining': result.remainingPoints.toString(),
        'X-RateLimit-Reset': result.resetTime.toISOString(),
      });

      if (!result.allowed) {
        const retryAfter = Math.ceil(result.msBeforeNext / 1000);
        res.set('Retry-After', retryAfter.toString());
        
        logger.warn(`Rate limit exceeded for ${key} on ${type} endpoint`, {
          key,
          type,
          totalHits: result.totalHits,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          endpoint: req.originalUrl
        });

        throw new AppError(
          'Rate limit exceeded. Please try again later.',
          429,
          'RATE_LIMIT_EXCEEDED',
          {
            retryAfter,
            resetTime: result.resetTime,
            limit: rateLimiterConfigs[type as keyof typeof rateLimiterConfigs]?.points || 100
          }
        );
      }

      next();
    } catch (error) {
      if (error instanceof AppError) {
        next(error);
      } else {
        logger.error('Rate limiter error:', error);
        // If rate limiter fails, allow the request to proceed
        next();
      }
    }
  };
};

// Pre-configured middleware for different endpoints
export const rateLimiter = createRateLimiter('general');
export const authRateLimiter = createRateLimiter('auth');
export const knowledgeRateLimiter = createRateLimiter('knowledge');
export const queryRateLimiter = createRateLimiter('query');
export const agentRateLimiter = createRateLimiter('agent');

// Strict rate limiter for sensitive operations
export const strictRateLimiter = createRateLimiter('auth', 2);

// Custom rate limiter for specific use cases
export const customRateLimiter = (points: number, type: string = 'general') => {
  return createRateLimiter(type, points);
};

// Rate limiter for file uploads or heavy operations
export const heavyOperationRateLimiter = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const key = `heavy_op_${req.ip}`;
  
  try {
    const result = await rateLimiterManager.checkLimit('general', key, 5); // Consume 5 points for heavy operations
    
    if (!result.allowed) {
      const retryAfter = Math.ceil(result.msBeforeNext / 1000);
      res.set('Retry-After', retryAfter.toString());
      
      throw new AppError(
        'Rate limit exceeded for heavy operations. Please try again later.',
        429,
        'HEAVY_OPERATION_RATE_LIMIT_EXCEEDED',
        { retryAfter, resetTime: result.resetTime }
      );
    }
    
    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
    } else {
      logger.error('Heavy operation rate limiter error:', error);
      next();
    }
  }
};

// Burst rate limiter for sudden spikes
export const burstRateLimiter = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const key = `burst_${req.ip}`;
  
  try {
    // Allow 10 requests in 10 seconds, then block for 30 seconds
    const limiter = new RateLimiterRedis({
      storeClient: RedisManager.getClient(),
      keyPrefix: 'rl_burst',
      points: 10,
      duration: 10,
      blockDuration: 30,
    });

    await limiter.consume(key);
    next();
  } catch (rejRes) {
    const retryAfter = Math.ceil((rejRes as any).msBeforeNext / 1000);
    res.set('Retry-After', retryAfter.toString());
    
    throw new AppError(
      'Burst rate limit exceeded. Please slow down.',
      429,
      'BURST_RATE_LIMIT_EXCEEDED',
      { retryAfter }
    );
  }
};

export { rateLimiterManager };
import { createClient, RedisClientType } from 'redis';
import { logger } from '../utils/logger';
import { Agent, KnowledgeNode } from '../types/AgentMesh';

export class RedisManager {
  private static client: RedisClientType;
  private static isConnected: boolean = false;

  static async initialize(): Promise<void> {
    try {
      const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
      
      this.client = createClient({
        url: redisUrl,
        socket: {
          connectTimeout: 60000,
          reconnectStrategy: (retries) => Math.min(retries * 50, 500)
        }
      });

      this.client.on('error', (error) => {
        logger.error('Redis client error:', error);
      });

      this.client.on('connect', () => {
        logger.info('Redis client connected');
      });

      this.client.on('reconnecting', () => {
        logger.info('Redis client reconnecting');
      });

      this.client.on('ready', () => {
        logger.info('Redis client ready');
      });

      await this.client.connect();
      this.isConnected = true;
      
      logger.info('Redis connection established');
    } catch (error) {
      logger.error('Failed to connect to Redis:', error);
      throw error;
    }
  }

  static async close(): Promise<void> {
    if (this.client && this.isConnected) {
      await this.client.quit();
      this.isConnected = false;
      logger.info('Redis connection closed');
    }
  }

  static getClient(): RedisClientType {
    if (!this.isConnected || !this.client) {
      throw new Error('Redis not connected');
    }
    return this.client;
  }

  // Agent caching
  static async setAgent(agentId: string, agent: Agent, ttl: number = 3600): Promise<void> {
    try {
      const key = `agent:${agentId}`;
      await this.client.setEx(key, ttl, JSON.stringify(agent));
      logger.debug(`Agent cached: ${agentId}`);
    } catch (error) {
      logger.error(`Failed to cache agent ${agentId}:`, error);
      throw error;
    }
  }

  static async getAgent(agentId: string): Promise<Agent | null> {
    try {
      const key = `agent:${agentId}`;
      const data = await this.client.get(key);
      
      if (!data) {
        return null;
      }

      return JSON.parse(data) as Agent;
    } catch (error) {
      logger.error(`Failed to get cached agent ${agentId}:`, error);
      return null;
    }
  }

  static async deleteAgent(agentId: string): Promise<void> {
    try {
      const key = `agent:${agentId}`;
      await this.client.del(key);
      logger.debug(`Agent cache deleted: ${agentId}`);
    } catch (error) {
      logger.error(`Failed to delete cached agent ${agentId}:`, error);
      throw error;
    }
  }

  // Knowledge node caching
  static async setKnowledgeNode(nodeId: string, node: KnowledgeNode, ttl: number = 1800): Promise<void> {
    try {
      const key = `knowledge:${nodeId}`;
      await this.client.setEx(key, ttl, JSON.stringify(node));
      logger.debug(`Knowledge node cached: ${nodeId}`);
    } catch (error) {
      logger.error(`Failed to cache knowledge node ${nodeId}:`, error);
      throw error;
    }
  }

  static async getKnowledgeNode(nodeId: string): Promise<KnowledgeNode | null> {
    try {
      const key = `knowledge:${nodeId}`;
      const data = await this.client.get(key);
      
      if (!data) {
        return null;
      }

      const node = JSON.parse(data) as KnowledgeNode;
      // Convert timestamp back to Date object
      node.timestamp = new Date(node.timestamp);
      return node;
    } catch (error) {
      logger.error(`Failed to get cached knowledge node ${nodeId}:`, error);
      return null;
    }
  }

  static async deleteKnowledgeNode(nodeId: string): Promise<void> {
    try {
      const key = `knowledge:${nodeId}`;
      await this.client.del(key);
      logger.debug(`Knowledge node cache deleted: ${nodeId}`);
    } catch (error) {
      logger.error(`Failed to delete cached knowledge node ${nodeId}:`, error);
      throw error;
    }
  }

  // Query result caching
  static async setQueryResult(queryHash: string, result: any, ttl: number = 300): Promise<void> {
    try {
      const key = `query:${queryHash}`;
      await this.client.setEx(key, ttl, JSON.stringify(result));
      logger.debug(`Query result cached: ${queryHash}`);
    } catch (error) {
      logger.error(`Failed to cache query result ${queryHash}:`, error);
      throw error;
    }
  }

  static async getQueryResult(queryHash: string): Promise<any | null> {
    try {
      const key = `query:${queryHash}`;
      const data = await this.client.get(key);
      
      if (!data) {
        return null;
      }

      return JSON.parse(data);
    } catch (error) {
      logger.error(`Failed to get cached query result ${queryHash}:`, error);
      return null;
    }
  }

  // Counters and metrics
  static async incrementCounter(key: string, increment: number = 1): Promise<number> {
    try {
      const counterKey = `counter:${key}`;
      return await this.client.incrBy(counterKey, increment);
    } catch (error) {
      logger.error(`Failed to increment counter ${key}:`, error);
      throw error;
    }
  }

  static async getCounter(key: string): Promise<number> {
    try {
      const counterKey = `counter:${key}`;
      const value = await this.client.get(counterKey);
      return value ? parseInt(value, 10) : 0;
    } catch (error) {
      logger.error(`Failed to get counter ${key}:`, error);
      return 0;
    }
  }

  static async setCounter(key: string, value: number): Promise<void> {
    try {
      const counterKey = `counter:${key}`;
      await this.client.set(counterKey, value.toString());
    } catch (error) {
      logger.error(`Failed to set counter ${key}:`, error);
      throw error;
    }
  }

  // Session management
  static async setSession(sessionId: string, data: any, ttl: number = 86400): Promise<void> {
    try {
      const key = `session:${sessionId}`;
      await this.client.setEx(key, ttl, JSON.stringify(data));
      logger.debug(`Session cached: ${sessionId}`);
    } catch (error) {
      logger.error(`Failed to cache session ${sessionId}:`, error);
      throw error;
    }
  }

  static async getSession(sessionId: string): Promise<any | null> {
    try {
      const key = `session:${sessionId}`;
      const data = await this.client.get(key);
      
      if (!data) {
        return null;
      }

      return JSON.parse(data);
    } catch (error) {
      logger.error(`Failed to get session ${sessionId}:`, error);
      return null;
    }
  }

  static async deleteSession(sessionId: string): Promise<void> {
    try {
      const key = `session:${sessionId}`;
      await this.client.del(key);
      logger.debug(`Session deleted: ${sessionId}`);
    } catch (error) {
      logger.error(`Failed to delete session ${sessionId}:`, error);
      throw error;
    }
  }

  // Real-time data
  static async publishEvent(channel: string, event: any): Promise<void> {
    try {
      await this.client.publish(channel, JSON.stringify(event));
      logger.debug(`Event published to channel ${channel}`);
    } catch (error) {
      logger.error(`Failed to publish event to channel ${channel}:`, error);
      throw error;
    }
  }

  static async subscribe(channel: string, callback: (message: string) => void): Promise<void> {
    try {
      const subscriber = this.client.duplicate();
      await subscriber.connect();
      
      await subscriber.subscribe(channel, (message) => {
        callback(message);
      });
      
      logger.info(`Subscribed to channel: ${channel}`);
    } catch (error) {
      logger.error(`Failed to subscribe to channel ${channel}:`, error);
      throw error;
    }
  }

  // Rate limiting
  static async checkRateLimit(key: string, limit: number, window: number): Promise<{
    allowed: boolean;
    remaining: number;
    resetTime: number;
  }> {
    try {
      const rateLimitKey = `rate_limit:${key}`;
      const current = await this.client.incr(rateLimitKey);
      
      if (current === 1) {
        await this.client.expire(rateLimitKey, window);
      }
      
      const ttl = await this.client.ttl(rateLimitKey);
      const resetTime = Date.now() + (ttl * 1000);
      
      return {
        allowed: current <= limit,
        remaining: Math.max(0, limit - current),
        resetTime
      };
    } catch (error) {
      logger.error(`Failed to check rate limit for ${key}:`, error);
      throw error;
    }
  }

  // Distributed locks
  static async acquireLock(lockKey: string, ttl: number = 30): Promise<boolean> {
    try {
      const key = `lock:${lockKey}`;
      const result = await this.client.set(key, '1', {
        EX: ttl,
        NX: true
      });
      
      return result === 'OK';
    } catch (error) {
      logger.error(`Failed to acquire lock ${lockKey}:`, error);
      return false;
    }
  }

  static async releaseLock(lockKey: string): Promise<void> {
    try {
      const key = `lock:${lockKey}`;
      await this.client.del(key);
      logger.debug(`Lock released: ${lockKey}`);
    } catch (error) {
      logger.error(`Failed to release lock ${lockKey}:`, error);
      throw error;
    }
  }

  // Bulk operations
  static async setMultiple(keyValuePairs: Array<{ key: string; value: any; ttl?: number }>): Promise<void> {
    try {
      const pipeline = this.client.multi();
      
      for (const { key, value, ttl } of keyValuePairs) {
        if (ttl) {
          pipeline.setEx(key, ttl, JSON.stringify(value));
        } else {
          pipeline.set(key, JSON.stringify(value));
        }
      }
      
      await pipeline.exec();
      logger.debug(`Bulk set operation completed for ${keyValuePairs.length} keys`);
    } catch (error) {
      logger.error('Failed to execute bulk set operation:', error);
      throw error;
    }
  }

  static async getMultiple(keys: string[]): Promise<Record<string, any>> {
    try {
      const values = await this.client.mGet(keys);
      const result: Record<string, any> = {};
      
      keys.forEach((key, index) => {
        const value = values[index];
        if (value !== null) {
          try {
            result[key] = JSON.parse(value);
          } catch {
            result[key] = value;
          }
        }
      });
      
      return result;
    } catch (error) {
      logger.error('Failed to execute bulk get operation:', error);
      throw error;
    }
  }

  // Health check
  static async healthCheck(): Promise<boolean> {
    try {
      const result = await this.client.ping();
      return result === 'PONG';
    } catch (error) {
      logger.error('Redis health check failed:', error);
      return false;
    }
  }

  // Clear cache patterns
  static async clearPattern(pattern: string): Promise<number> {
    try {
      const keys = await this.client.keys(pattern);
      if (keys.length === 0) {
        return 0;
      }
      
      await this.client.del(keys);
      logger.info(`Cleared ${keys.length} keys matching pattern: ${pattern}`);
      return keys.length;
    } catch (error) {
      logger.error(`Failed to clear pattern ${pattern}:`, error);
      throw error;
    }
  }
}
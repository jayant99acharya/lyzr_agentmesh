import { Router, Request, Response } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import { knowledgeRateLimiter } from '../middleware/rateLimiter';
import { AgentMeshCore } from '../core/AgentMeshCore';
import { 
  KnowledgeInsertionRequest, 
  ApiResponse, 
  PaginatedResponse,
  KnowledgeNode,
  InsightData
} from '../types/AgentMesh';
import { logger } from '../utils/logger';
import Joi from 'joi';
import { BadRequestError, NotFoundError } from '../middleware/errorHandler';
import crypto from 'crypto';
import { RedisManager } from '../services/RedisManager';

const router = Router();

// Validation schemas
const knowledgeInsertionSchema = Joi.object({
  agentId: Joi.string().required(),
  insight: Joi.object({
    type: Joi.string().required(),
    data: Joi.any().required(),
    confidence: Joi.number().min(0).max(1).optional(),
    tags: Joi.array().items(Joi.string()).optional(),
    metadata: Joi.object().optional()
  }).required()
});

const knowledgeQuerySchema = Joi.object({
  type: Joi.string().optional(),
  tags: Joi.array().items(Joi.string()).optional(),
  agentId: Joi.string().optional(),
  confidenceMin: Joi.number().min(0).max(1).optional(),
  timeRange: Joi.object({
    start: Joi.string().isoDate().optional(),
    end: Joi.string().isoDate().optional()
  }).optional(),
  limit: Joi.number().min(1).max(100).optional(),
  offset: Joi.number().min(0).optional(),
  page: Joi.number().min(1).optional()
});

// Apply rate limiting to all knowledge routes
router.use(knowledgeRateLimiter);

/**
 * @route POST /api/knowledge/insert
 * @desc Insert new knowledge into the mesh
 * @access Public
 */
router.post('/insert', asyncHandler(async (req: Request, res: Response) => {
  const { error, value } = knowledgeInsertionSchema.validate(req.body);
  
  if (error) {
    throw BadRequestError('Invalid knowledge insertion data', error.details);
  }

  const { agentId, insight } = value as KnowledgeInsertionRequest;
  const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
  
  const knowledgeNode = await agentMeshCore.insertKnowledge(agentId, insight);

  logger.info(`Knowledge inserted: ${knowledgeNode.id} by agent ${agentId}`);

  const response: ApiResponse<KnowledgeNode> = {
    success: true,
    data: knowledgeNode,
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.status(201).json(response);
}));

/**
 * @route POST /api/knowledge/bulk-insert
 * @desc Insert multiple knowledge nodes at once
 * @access Public
 */
router.post('/bulk-insert', asyncHandler(async (req: Request, res: Response) => {
  const bulkInsertSchema = Joi.object({
    agentId: Joi.string().required(),
    insights: Joi.array().items(
      Joi.object({
        type: Joi.string().required(),
        data: Joi.any().required(),
        confidence: Joi.number().min(0).max(1).optional(),
        tags: Joi.array().items(Joi.string()).optional(),
        metadata: Joi.object().optional()
      })
    ).min(1).max(50).required() // Limit bulk operations
  });

  const { error, value } = bulkInsertSchema.validate(req.body);
  
  if (error) {
    throw BadRequestError('Invalid bulk insertion data', error.details);
  }

  const { agentId, insights } = value;
  const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
  
  const insertedNodes: KnowledgeNode[] = [];
  const errors: Array<{ index: number; error: string }> = [];

  for (let i = 0; i < insights.length; i++) {
    try {
      const knowledgeNode = await agentMeshCore.insertKnowledge(agentId, insights[i]);
      insertedNodes.push(knowledgeNode);
    } catch (err) {
      errors.push({
        index: i,
        error: err instanceof Error ? err.message : 'Unknown error'
      });
    }
  }

  logger.info(`Bulk knowledge insertion: ${insertedNodes.length}/${insights.length} successful for agent ${agentId}`);

  const response: ApiResponse<{
    inserted: KnowledgeNode[];
    errors: Array<{ index: number; error: string }>;
    summary: {
      total: number;
      successful: number;
      failed: number;
    };
  }> = {
    success: true,
    data: {
      inserted: insertedNodes,
      errors,
      summary: {
        total: insights.length,
        successful: insertedNodes.length,
        failed: errors.length
      }
    },
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.status(201).json(response);
}));

/**
 * @route GET /api/knowledge/query
 * @desc Query knowledge from the mesh
 * @access Public
 */
router.get('/query', asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { error, value } = knowledgeQuerySchema.validate(req.query);
  
  if (error) {
    throw BadRequestError('Invalid query parameters', error.details);
  }

  // Generate cache key for this query
  const queryString = JSON.stringify(value);
  const queryHash = crypto.createHash('md5').update(queryString).digest('hex');
  
  // Check cache first
  const cachedResult = await RedisManager.getQueryResult(queryHash);
  if (cachedResult) {
    logger.debug(`Query result served from cache: ${queryHash}`);
    res.json(cachedResult);
    return;
  }

  const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
  
  // Convert page to offset if provided
  if (value.page && !value.offset) {
    const limit = value.limit || 20;
    value.offset = (value.page - 1) * limit;
  }

  // Convert time range strings to Date objects
  if (value.timeRange) {
    if (value.timeRange.start) {
      value.timeRange.start = new Date(value.timeRange.start);
    }
    if (value.timeRange.end) {
      value.timeRange.end = new Date(value.timeRange.end);
    }
  }

  const queryResult = await agentMeshCore.queryKnowledge(value);

  const page = value.page || Math.floor((value.offset || 0) / (value.limit || 20)) + 1;
  const limit = value.limit || 20;
  const totalPages = Math.ceil(queryResult.total / limit);

  const response: PaginatedResponse<KnowledgeNode> = {
    success: true,
    data: queryResult.nodes,
    pagination: {
      page,
      limit,
      total: queryResult.total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1
    },
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  // Cache the result for 5 minutes
  await RedisManager.setQueryResult(queryHash, response, 300);

  res.json(response);
}));

/**
 * @route GET /api/knowledge/:nodeId
 * @desc Get a specific knowledge node by ID
 * @access Public
 */
router.get('/:nodeId', asyncHandler(async (req: Request, res: Response) => {
  const { nodeId } = req.params;
  
  // Check cache first
  let knowledgeNode = await RedisManager.getKnowledgeNode(nodeId);
  
  if (!knowledgeNode) {
    const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
    knowledgeNode = (agentMeshCore as any).knowledgeGraph.get(nodeId) as KnowledgeNode;
    
    if (knowledgeNode) {
      // Cache for 30 minutes
      await RedisManager.setKnowledgeNode(nodeId, knowledgeNode, 1800);
    }
  }

  if (!knowledgeNode) {
    throw NotFoundError(`Knowledge node not found: ${nodeId}`);
  }

  const response: ApiResponse<KnowledgeNode> = {
    success: true,
    data: knowledgeNode,
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.json(response);
}));

/**
 * @route GET /api/knowledge/:nodeId/relationships
 * @desc Get relationships for a specific knowledge node
 * @access Public
 */
router.get('/:nodeId/relationships', asyncHandler(async (req: Request, res: Response) => {
  const { nodeId } = req.params;
  const depth = Math.min(parseInt(req.query.depth as string) || 1, 3); // Limit depth to prevent performance issues
  
  const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
  const knowledgeNode = (agentMeshCore as any).knowledgeGraph.get(nodeId) as KnowledgeNode;

  if (!knowledgeNode) {
    throw NotFoundError(`Knowledge node not found: ${nodeId}`);
  }

  // Get direct relationships
  const edges = (agentMeshCore as any).edges.get(nodeId) || [];
  
  // Get related nodes
  const relatedNodes: KnowledgeNode[] = [];
  const visitedNodes = new Set<string>([nodeId]);
  
  const getRelatedNodesRecursive = (currentNodeId: string, currentDepth: number) => {
    if (currentDepth >= depth) return;
    
    const currentEdges = (agentMeshCore as any).edges.get(currentNodeId) || [];
    
    for (const edge of currentEdges) {
      if (!visitedNodes.has(edge.targetId)) {
        const relatedNode = (agentMeshCore as any).knowledgeGraph.get(edge.targetId) as KnowledgeNode;
        if (relatedNode) {
          relatedNodes.push(relatedNode);
          visitedNodes.add(edge.targetId);
          getRelatedNodesRecursive(edge.targetId, currentDepth + 1);
        }
      }
    }
  };

  getRelatedNodesRecursive(nodeId, 0);

  const response: ApiResponse<{
    node: KnowledgeNode;
    relationships: any[];
    relatedNodes: KnowledgeNode[];
    depth: number;
  }> = {
    success: true,
    data: {
      node: knowledgeNode,
      relationships: edges,
      relatedNodes,
      depth
    },
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.json(response);
}));

/**
 * @route POST /api/knowledge/search/similarity
 * @desc Search for similar knowledge nodes
 * @access Public
 */
router.post('/search/similarity', asyncHandler(async (req: Request, res: Response) => {
  const similaritySearchSchema = Joi.object({
    content: Joi.any().required(),
    threshold: Joi.number().min(0).max(1).default(0.7),
    limit: Joi.number().min(1).max(50).default(10),
    includeMetadata: Joi.boolean().default(true)
  });

  const { error, value } = similaritySearchSchema.validate(req.body);
  
  if (error) {
    throw BadRequestError('Invalid similarity search parameters', error.details);
  }

  const { content, threshold, limit, includeMetadata } = value;
  const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
  
  // Create a temporary knowledge node for similarity comparison
  const tempNode: Partial<KnowledgeNode> = {
    content,
    type: 'similarity_search',
    tags: [],
    confidence: 1.0
  };

  // Find similar nodes (simplified implementation)
  const allNodes = Array.from((agentMeshCore as any).knowledgeGraph.values()) as KnowledgeNode[];
  const similarNodes: Array<{ node: KnowledgeNode; similarity: number }> = [];

  for (const node of allNodes) {
    const similarity = (agentMeshCore as any).calculateSimilarity(tempNode, node);
    if (similarity >= threshold) {
      similarNodes.push({ node, similarity });
    }
  }

  // Sort by similarity and limit results
  similarNodes.sort((a, b) => b.similarity - a.similarity);
  const limitedResults = similarNodes.slice(0, limit);

  const response: ApiResponse<Array<{ node: KnowledgeNode; similarity: number }>> = {
    success: true,
    data: limitedResults,
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.json(response);
}));

/**
 * @route GET /api/knowledge/stats/overview
 * @desc Get knowledge statistics and overview
 * @access Public
 */
router.get('/stats/overview', asyncHandler(async (req: Request, res: Response) => {
  const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
  const allNodes = Array.from((agentMeshCore as any).knowledgeGraph.values()) as KnowledgeNode[];
  
  const stats = {
    totalNodes: allNodes.length,
    nodesByType: {} as Record<string, number>,
    nodesByAgent: {} as Record<string, number>,
    averageConfidence: 0,
    confidenceDistribution: {
      high: 0, // > 0.8
      medium: 0, // 0.5 - 0.8
      low: 0 // < 0.5
    },
    recentActivity: {
      last24h: 0,
      last7d: 0,
      last30d: 0
    },
    topTags: [] as Array<{ tag: string; count: number }>
  };

  const now = new Date();
  const day = 24 * 60 * 60 * 1000;
  const tagCounts: Record<string, number> = {};

  let totalConfidence = 0;

  for (const node of allNodes) {
    // Type distribution
    stats.nodesByType[node.type] = (stats.nodesByType[node.type] || 0) + 1;
    
    // Agent distribution
    stats.nodesByAgent[node.agentId] = (stats.nodesByAgent[node.agentId] || 0) + 1;
    
    // Confidence
    totalConfidence += node.confidence;
    if (node.confidence > 0.8) stats.confidenceDistribution.high++;
    else if (node.confidence >= 0.5) stats.confidenceDistribution.medium++;
    else stats.confidenceDistribution.low++;
    
    // Recent activity
    const nodeAge = now.getTime() - node.timestamp.getTime();
    if (nodeAge <= day) stats.recentActivity.last24h++;
    if (nodeAge <= 7 * day) stats.recentActivity.last7d++;
    if (nodeAge <= 30 * day) stats.recentActivity.last30d++;
    
    // Tags
    for (const tag of node.tags) {
      tagCounts[tag] = (tagCounts[tag] || 0) + 1;
    }
  }

  stats.averageConfidence = allNodes.length > 0 ? totalConfidence / allNodes.length : 0;
  
  // Top 10 tags
  stats.topTags = Object.entries(tagCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 10)
    .map(([tag, count]) => ({ tag, count }));

  const response: ApiResponse<typeof stats> = {
    success: true,
    data: stats,
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.json(response);
}));

export default router;
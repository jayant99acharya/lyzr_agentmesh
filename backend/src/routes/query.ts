import { Router, Request, Response } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import { queryRateLimiter } from '../middleware/rateLimiter';
import { AgentMeshCore } from '../core/AgentMeshCore';
import { ApiResponse, KnowledgeNode } from '../types/AgentMesh';
import { logger } from '../utils/logger';
import Joi from 'joi';
import { BadRequestError } from '../middleware/errorHandler';

const router = Router();

// Apply rate limiting to all query routes
router.use(queryRateLimiter);

/**
 * @route POST /api/query/advanced
 * @desc Advanced query with complex filters and aggregations
 * @access Public
 */
router.post('/advanced', asyncHandler(async (req: Request, res: Response) => {
  const advancedQuerySchema = Joi.object({
    filters: Joi.array().items(
      Joi.object({
        field: Joi.string().required(),
        operator: Joi.string().valid('eq', 'ne', 'gt', 'gte', 'lt', 'lte', 'in', 'nin', 'contains', 'regex').required(),
        value: Joi.any().required()
      })
    ).optional(),
    aggregations: Joi.array().items(
      Joi.object({
        field: Joi.string().required(),
        operation: Joi.string().valid('count', 'sum', 'avg', 'min', 'max', 'group').required(),
        alias: Joi.string().optional()
      })
    ).optional(),
    sort: Joi.array().items(
      Joi.object({
        field: Joi.string().required(),
        direction: Joi.string().valid('asc', 'desc').default('desc')
      })
    ).optional(),
    limit: Joi.number().min(1).max(1000).default(50),
    offset: Joi.number().min(0).default(0)
  });

  const { error, value } = advancedQuerySchema.validate(req.body);
  
  if (error) {
    throw BadRequestError('Invalid advanced query parameters', error.details);
  }

  const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
  const allNodes = Array.from((agentMeshCore as any).knowledgeGraph.values()) as KnowledgeNode[];
  
  let filteredNodes = allNodes;

  // Apply filters
  if (value.filters) {
    for (const filter of value.filters) {
      filteredNodes = filteredNodes.filter(node => {
        const fieldValue = getNestedValue(node, filter.field);
        return applyFilter(fieldValue, filter.operator, filter.value);
      });
    }
  }

  // Apply sorting
  if (value.sort) {
    filteredNodes.sort((a, b) => {
      for (const sortRule of value.sort) {
        const aValue = getNestedValue(a, sortRule.field);
        const bValue = getNestedValue(b, sortRule.field);
        
        let comparison = 0;
        if (aValue < bValue) comparison = -1;
        else if (aValue > bValue) comparison = 1;
        
        if (comparison !== 0) {
          return sortRule.direction === 'desc' ? -comparison : comparison;
        }
      }
      return 0;
    });
  }

  // Apply pagination
  const paginatedNodes = filteredNodes.slice(value.offset, value.offset + value.limit);

  // Calculate aggregations
  const aggregationResults: Record<string, any> = {};
  if (value.aggregations) {
    for (const agg of value.aggregations) {
      const alias = agg.alias || `${agg.operation}_${agg.field}`;
      aggregationResults[alias] = calculateAggregation(filteredNodes, agg.field, agg.operation);
    }
  }

  const response: ApiResponse<{
    nodes: KnowledgeNode[];
    total: number;
    aggregations: Record<string, any>;
    query: any;
  }> = {
    success: true,
    data: {
      nodes: paginatedNodes,
      total: filteredNodes.length,
      aggregations: aggregationResults,
      query: value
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
 * @route POST /api/query/graph
 * @desc Query the knowledge graph with graph-specific operations
 * @access Public
 */
router.post('/graph', asyncHandler(async (req: Request, res: Response) => {
  const graphQuerySchema = Joi.object({
    startNodes: Joi.array().items(Joi.string()).optional(),
    traversal: Joi.object({
      direction: Joi.string().valid('outgoing', 'incoming', 'both').default('outgoing'),
      maxDepth: Joi.number().min(1).max(5).default(2),
      relationshipTypes: Joi.array().items(Joi.string()).optional(),
      minWeight: Joi.number().min(0).max(1).optional()
    }).optional(),
    nodeFilters: Joi.object({
      types: Joi.array().items(Joi.string()).optional(),
      confidenceMin: Joi.number().min(0).max(1).optional(),
      tags: Joi.array().items(Joi.string()).optional()
    }).optional(),
    returnFormat: Joi.string().valid('nodes', 'edges', 'both').default('both')
  });

  const { error, value } = graphQuerySchema.validate(req.body);
  
  if (error) {
    throw BadRequestError('Invalid graph query parameters', error.details);
  }

  const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
  
  // Get starting nodes
  let startingNodes: KnowledgeNode[] = [];
  if (value.startNodes && value.startNodes.length > 0) {
    startingNodes = value.startNodes
      .map((nodeId: string) => (agentMeshCore as any).knowledgeGraph.get(nodeId))
      .filter((node: KnowledgeNode) => node !== undefined);
  } else {
    // If no start nodes specified, use all nodes as potential starting points
    startingNodes = Array.from((agentMeshCore as any).knowledgeGraph.values());
  }

  // Apply node filters
  if (value.nodeFilters) {
    if (value.nodeFilters.types) {
      startingNodes = startingNodes.filter(node => value.nodeFilters.types.includes(node.type));
    }
    if (value.nodeFilters.confidenceMin) {
      startingNodes = startingNodes.filter(node => node.confidence >= value.nodeFilters.confidenceMin);
    }
    if (value.nodeFilters.tags) {
      startingNodes = startingNodes.filter(node => 
        value.nodeFilters.tags.some((tag: string) => node.tags.includes(tag))
      );
    }
  }

  // Perform graph traversal
  const visitedNodes = new Set<string>();
  const visitedEdges = new Set<string>();
  const resultNodes: KnowledgeNode[] = [];
  const resultEdges: any[] = [];

  const traverseGraph = (nodeId: string, currentDepth: number) => {
    if (currentDepth >= (value.traversal?.maxDepth || 2) || visitedNodes.has(nodeId)) {
      return;
    }

    visitedNodes.add(nodeId);
    const node = (agentMeshCore as any).knowledgeGraph.get(nodeId);
    if (node) {
      resultNodes.push(node);
    }

    const edges = (agentMeshCore as any).edges.get(nodeId) || [];
    
    for (const edge of edges) {
      // Apply edge filters
      if (value.traversal?.relationshipTypes && 
          !value.traversal.relationshipTypes.includes(edge.type)) {
        continue;
      }
      
      if (value.traversal?.minWeight && edge.weight < value.traversal.minWeight) {
        continue;
      }

      const edgeKey = `${edge.sourceId}-${edge.targetId}`;
      if (!visitedEdges.has(edgeKey)) {
        visitedEdges.add(edgeKey);
        resultEdges.push(edge);
        
        // Continue traversal
        traverseGraph(edge.targetId, currentDepth + 1);
      }
    }
  };

  // Start traversal from each starting node
  for (const startNode of startingNodes.slice(0, 10)) { // Limit starting nodes to prevent performance issues
    traverseGraph(startNode.id, 0);
  }

  // Prepare response based on return format
  let responseData: any = {};
  
  if (value.returnFormat === 'nodes' || value.returnFormat === 'both') {
    responseData.nodes = resultNodes;
  }
  
  if (value.returnFormat === 'edges' || value.returnFormat === 'both') {
    responseData.edges = resultEdges;
  }

  responseData.statistics = {
    totalNodes: resultNodes.length,
    totalEdges: resultEdges.length,
    startingNodes: startingNodes.length,
    maxDepthReached: Math.max(...resultNodes.map(node => 
      calculateNodeDepth(node.id, value.startNodes || [])
    ))
  };

  const response: ApiResponse<typeof responseData> = {
    success: true,
    data: responseData,
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.json(response);
}));

/**
 * @route POST /api/query/temporal
 * @desc Query knowledge with temporal analysis
 * @access Public
 */
router.post('/temporal', asyncHandler(async (req: Request, res: Response) => {
  const temporalQuerySchema = Joi.object({
    timeRange: Joi.object({
      start: Joi.string().isoDate().required(),
      end: Joi.string().isoDate().required()
    }).required(),
    granularity: Joi.string().valid('hour', 'day', 'week', 'month').default('day'),
    metrics: Joi.array().items(
      Joi.string().valid('count', 'confidence_avg', 'agent_diversity', 'type_diversity')
    ).default(['count']),
    groupBy: Joi.array().items(
      Joi.string().valid('type', 'agentId', 'tags')
    ).optional(),
    filters: Joi.object({
      types: Joi.array().items(Joi.string()).optional(),
      agentIds: Joi.array().items(Joi.string()).optional(),
      confidenceMin: Joi.number().min(0).max(1).optional()
    }).optional()
  });

  const { error, value } = temporalQuerySchema.validate(req.body);
  
  if (error) {
    throw BadRequestError('Invalid temporal query parameters', error.details);
  }

  const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
  const allNodes = Array.from((agentMeshCore as any).knowledgeGraph.values()) as KnowledgeNode[];
  
  const startTime = new Date(value.timeRange.start);
  const endTime = new Date(value.timeRange.end);
  
  // Filter nodes by time range
  let filteredNodes = allNodes.filter(node => 
    node.timestamp >= startTime && node.timestamp <= endTime
  );

  // Apply additional filters
  if (value.filters) {
    if (value.filters.types) {
      filteredNodes = filteredNodes.filter(node => value.filters.types.includes(node.type));
    }
    if (value.filters.agentIds) {
      filteredNodes = filteredNodes.filter(node => value.filters.agentIds.includes(node.agentId));
    }
    if (value.filters.confidenceMin) {
      filteredNodes = filteredNodes.filter(node => node.confidence >= value.filters.confidenceMin);
    }
  }

  // Generate time buckets
  const timeBuckets = generateTimeBuckets(startTime, endTime, value.granularity);
  
  // Aggregate data by time buckets
  const timeSeriesData = timeBuckets.map(bucket => {
    const bucketNodes = filteredNodes.filter(node => 
      node.timestamp >= bucket.start && node.timestamp < bucket.end
    );

    const bucketData: any = {
      timestamp: bucket.start,
      period: bucket.label
    };

    // Calculate metrics
    for (const metric of value.metrics) {
      switch (metric) {
        case 'count':
          bucketData.count = bucketNodes.length;
          break;
        case 'confidence_avg':
          bucketData.confidence_avg = bucketNodes.length > 0 
            ? bucketNodes.reduce((sum, node) => sum + node.confidence, 0) / bucketNodes.length 
            : 0;
          break;
        case 'agent_diversity':
          bucketData.agent_diversity = new Set(bucketNodes.map(node => node.agentId)).size;
          break;
        case 'type_diversity':
          bucketData.type_diversity = new Set(bucketNodes.map(node => node.type)).size;
          break;
      }
    }

    // Group by additional dimensions
    if (value.groupBy) {
      for (const groupField of value.groupBy) {
        const groupKey = `by_${groupField}`;
        const groupCounts: Record<string, number> = {};
        
        for (const node of bucketNodes) {
          let groupValue: string;
          switch (groupField) {
            case 'type':
              groupValue = node.type;
              break;
            case 'agentId':
              groupValue = node.agentId;
              break;
            case 'tags':
              groupValue = node.tags.join(',') || 'no_tags';
              break;
            default:
              groupValue = 'unknown';
          }
          groupCounts[groupValue] = (groupCounts[groupValue] || 0) + 1;
        }
        
        bucketData[groupKey] = groupCounts;
      }
    }

    return bucketData;
  });

  const response: ApiResponse<{
    timeSeries: any[];
    summary: {
      totalNodes: number;
      timeRange: { start: Date; end: Date };
      granularity: string;
      metrics: string[];
    };
  }> = {
    success: true,
    data: {
      timeSeries: timeSeriesData,
      summary: {
        totalNodes: filteredNodes.length,
        timeRange: { start: startTime, end: endTime },
        granularity: value.granularity,
        metrics: value.metrics
      }
    },
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.json(response);
}));

// Helper functions
function getNestedValue(obj: any, path: string): any {
  return path.split('.').reduce((current, key) => current?.[key], obj);
}

function applyFilter(value: any, operator: string, filterValue: any): boolean {
  switch (operator) {
    case 'eq': return value === filterValue;
    case 'ne': return value !== filterValue;
    case 'gt': return value > filterValue;
    case 'gte': return value >= filterValue;
    case 'lt': return value < filterValue;
    case 'lte': return value <= filterValue;
    case 'in': return Array.isArray(filterValue) && filterValue.includes(value);
    case 'nin': return Array.isArray(filterValue) && !filterValue.includes(value);
    case 'contains': return String(value).toLowerCase().includes(String(filterValue).toLowerCase());
    case 'regex': return new RegExp(filterValue).test(String(value));
    default: return true;
  }
}

function calculateAggregation(nodes: KnowledgeNode[], field: string, operation: string): any {
  const values = nodes.map(node => getNestedValue(node, field)).filter(v => v !== undefined);
  
  switch (operation) {
    case 'count': return values.length;
    case 'sum': return values.reduce((sum, val) => sum + (Number(val) || 0), 0);
    case 'avg': return values.length > 0 ? values.reduce((sum, val) => sum + (Number(val) || 0), 0) / values.length : 0;
    case 'min': return values.length > 0 ? Math.min(...values.map(v => Number(v) || 0)) : 0;
    case 'max': return values.length > 0 ? Math.max(...values.map(v => Number(v) || 0)) : 0;
    case 'group': {
      const groups: Record<string, number> = {};
      for (const value of values) {
        const key = String(value);
        groups[key] = (groups[key] || 0) + 1;
      }
      return groups;
    }
    default: return null;
  }
}

function calculateNodeDepth(nodeId: string, startNodes: string[]): number {
  if (startNodes.includes(nodeId)) return 0;
  // Simplified depth calculation - in a real implementation, this would use BFS
  return 1;
}

function generateTimeBuckets(start: Date, end: Date, granularity: string): Array<{ start: Date; end: Date; label: string }> {
  const buckets: Array<{ start: Date; end: Date; label: string }> = [];
  let current = new Date(start);
  
  while (current < end) {
    const bucketStart = new Date(current);
    let bucketEnd: Date;
    let label: string;
    
    switch (granularity) {
      case 'hour':
        bucketEnd = new Date(current.getTime() + 60 * 60 * 1000);
        label = bucketStart.toISOString().substring(0, 13) + ':00';
        break;
      case 'day':
        bucketEnd = new Date(current.getTime() + 24 * 60 * 60 * 1000);
        label = bucketStart.toISOString().substring(0, 10);
        break;
      case 'week':
        bucketEnd = new Date(current.getTime() + 7 * 24 * 60 * 60 * 1000);
        label = `Week of ${bucketStart.toISOString().substring(0, 10)}`;
        break;
      case 'month':
        bucketEnd = new Date(current.getFullYear(), current.getMonth() + 1, 1);
        label = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}`;
        break;
      default:
        bucketEnd = new Date(current.getTime() + 24 * 60 * 60 * 1000);
        label = bucketStart.toISOString().substring(0, 10);
    }
    
    buckets.push({ start: bucketStart, end: bucketEnd, label });
    current = bucketEnd;
  }
  
  return buckets;
}

export default router;
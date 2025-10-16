import { Router, Request, Response } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import { rateLimiter } from '../middleware/rateLimiter';
import { AgentMeshCore } from '../core/AgentMeshCore';
import { ApiResponse, AnalyticsResult, KnowledgeNode, Agent } from '../types/AgentMesh';
import { logger } from '../utils/logger';
import Joi from 'joi';
import { BadRequestError } from '../middleware/errorHandler';

const router = Router();

// Apply rate limiting to all analytics routes
router.use(rateLimiter);

/**
 * @route GET /api/analytics/dashboard
 * @desc Get dashboard analytics overview
 * @access Public
 */
router.get('/dashboard', asyncHandler(async (req: Request, res: Response) => {
  const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
  const metrics = await agentMeshCore.getMeshMetrics();
  
  const allAgents = Array.from((agentMeshCore as any).agents.values()) as Agent[];
  const allKnowledge = Array.from((agentMeshCore as any).knowledgeGraph.values()) as KnowledgeNode[];
  
  // Calculate additional dashboard metrics
  const now = new Date();
  const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const last7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const last30d = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const dashboardData = {
    overview: {
      totalAgents: metrics.totalAgents,
      activeAgents: metrics.activeAgents,
      totalKnowledge: metrics.totalKnowledgeNodes,
      totalRelationships: metrics.totalRelationships,
      averageConfidence: metrics.averageConfidence
    },
    activity: {
      newAgentsLast24h: allAgents.filter(agent => agent.createdAt >= last24h).length,
      newAgentsLast7d: allAgents.filter(agent => agent.createdAt >= last7d).length,
      newKnowledgeLast24h: allKnowledge.filter(node => node.timestamp >= last24h).length,
      newKnowledgeLast7d: allKnowledge.filter(node => node.timestamp >= last7d).length,
      activeAgentsLast24h: allAgents.filter(agent => agent.lastActive >= last24h).length
    },
    distribution: {
      frameworks: metrics.frameworkDistribution,
      privacyLevels: metrics.privacyLevelDistribution,
      knowledgeTypes: metrics.knowledgeTypes.reduce((acc, type) => {
        acc[type] = allKnowledge.filter(node => node.type === type).length;
        return acc;
      }, {} as Record<string, number>)
    },
    trends: {
      confidenceTrend: calculateConfidenceTrend(allKnowledge),
      activityTrend: calculateActivityTrend(allKnowledge, 7),
      growthRate: calculateGrowthRate(allKnowledge, allAgents)
    },
    topPerformers: {
      mostActiveAgents: getMostActiveAgents(allAgents, 5),
      highestConfidenceAgents: getHighestConfidenceAgents(allAgents, allKnowledge, 5),
      mostConnectedNodes: getMostConnectedNodes(allKnowledge, (agentMeshCore as any).edges, 5)
    }
  };

  const response: ApiResponse<typeof dashboardData> = {
    success: true,
    data: dashboardData,
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.json(response);
}));

/**
 * @route POST /api/analytics/custom
 * @desc Run custom analytics query
 * @access Public
 */
router.post('/custom', asyncHandler(async (req: Request, res: Response) => {
  const customAnalyticsSchema = Joi.object({
    metric: Joi.string().required(),
    timeRange: Joi.object({
      start: Joi.string().isoDate().required(),
      end: Joi.string().isoDate().required()
    }).optional(),
    groupBy: Joi.array().items(Joi.string()).optional(),
    filters: Joi.object().optional(),
    aggregations: Joi.array().items(
      Joi.object({
        field: Joi.string().required(),
        operation: Joi.string().valid('count', 'sum', 'avg', 'min', 'max').required()
      })
    ).optional()
  });

  const { error, value } = customAnalyticsSchema.validate(req.body);
  
  if (error) {
    throw BadRequestError('Invalid custom analytics parameters', error.details);
  }

  const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
  const result = await runCustomAnalytics(agentMeshCore, value);

  const response: ApiResponse<AnalyticsResult> = {
    success: true,
    data: result,
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.json(response);
}));

/**
 * @route GET /api/analytics/network
 * @desc Get network analysis of the knowledge graph
 * @access Public
 */
router.get('/network', asyncHandler(async (req: Request, res: Response) => {
  const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
  const allNodes = Array.from((agentMeshCore as any).knowledgeGraph.values()) as KnowledgeNode[];
  const allEdges = Array.from((agentMeshCore as any).edges.values()).flat() as any[];

  const networkAnalysis = {
    nodes: {
      total: allNodes.length,
      byType: {} as Record<string, number>,
      byAgent: {} as Record<string, number>,
      isolated: 0,
      mostConnected: [] as Array<{ nodeId: string; connections: number; type: string }>
    },
    edges: {
      total: allEdges.length,
      byType: {} as Record<string, number>,
      averageWeight: 0,
      strongConnections: 0 // weight > 0.8
    },
    clusters: [] as Array<{
      id: string;
      size: number;
      density: number;
      avgConfidence: number;
      dominantType: string;
    }>,
    centrality: {
      mostCentral: [] as Array<{ nodeId: string; centrality: number; type: string }>,
      bridges: [] as Array<{ nodeId: string; bridgeScore: number }>
    },
    connectivity: {
      connectedComponents: 0,
      averagePathLength: 0,
      diameter: 0,
      density: 0
    }
  };

  // Analyze nodes
  const connectionCounts = new Map<string, number>();
  
  for (const node of allNodes) {
    networkAnalysis.nodes.byType[node.type] = (networkAnalysis.nodes.byType[node.type] || 0) + 1;
    networkAnalysis.nodes.byAgent[node.agentId] = (networkAnalysis.nodes.byAgent[node.agentId] || 0) + 1;
    connectionCounts.set(node.id, 0);
  }

  // Analyze edges
  let totalWeight = 0;
  for (const edge of allEdges) {
    const edgeObj = edge as any;
    networkAnalysis.edges.byType[edgeObj.type] = (networkAnalysis.edges.byType[edgeObj.type] || 0) + 1;
    totalWeight += edgeObj.weight;
    
    if (edgeObj.weight > 0.8) {
      networkAnalysis.edges.strongConnections++;
    }

    // Count connections
    const sourceConnections = connectionCounts.get(edgeObj.sourceId) || 0;
    const targetConnections = connectionCounts.get(edgeObj.targetId) || 0;
    connectionCounts.set(edgeObj.sourceId, sourceConnections + 1);
    connectionCounts.set(edgeObj.targetId, targetConnections + 1);
  }

  networkAnalysis.edges.averageWeight = allEdges.length > 0 ? totalWeight / allEdges.length : 0;

  // Find isolated nodes and most connected
  for (const [nodeId, connections] of connectionCounts.entries()) {
    if (connections === 0) {
      networkAnalysis.nodes.isolated++;
    }
    
    const node = allNodes.find(n => n.id === nodeId);
    if (node) {
      networkAnalysis.nodes.mostConnected.push({
        nodeId,
        connections,
        type: node.type
      });
    }
  }

  // Sort most connected nodes
  networkAnalysis.nodes.mostConnected.sort((a, b) => b.connections - a.connections);
  networkAnalysis.nodes.mostConnected = networkAnalysis.nodes.mostConnected.slice(0, 10);

  // Calculate network density
  const maxPossibleEdges = (allNodes.length * (allNodes.length - 1)) / 2;
  networkAnalysis.connectivity.density = maxPossibleEdges > 0 ? allEdges.length / maxPossibleEdges : 0;

  // Simple cluster detection (in production, use more sophisticated algorithms)
  const clusters = detectClusters(allNodes, allEdges);
  networkAnalysis.clusters = clusters.slice(0, 10); // Top 10 clusters

  const response: ApiResponse<typeof networkAnalysis> = {
    success: true,
    data: networkAnalysis,
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.json(response);
}));

/**
 * @route GET /api/analytics/agents/:agentId
 * @desc Get detailed analytics for a specific agent
 * @access Public
 */
router.get('/agents/:agentId', asyncHandler(async (req: Request, res: Response) => {
  const { agentId } = req.params;
  const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
  
  const insights = await agentMeshCore.getAgentInsights(agentId);
  const allKnowledge = Array.from((agentMeshCore as any).knowledgeGraph.values()) as KnowledgeNode[];
  
  // Calculate additional agent-specific analytics
  const agentAnalytics = {
    agent: insights.agent,
    performance: {
      totalContributions: insights.metrics.totalContributions,
      averageConfidence: insights.metrics.averageConfidence,
      trustScore: insights.metrics.trustScore,
      knowledgeTypes: insights.metrics.knowledgeTypes,
      relationshipCount: insights.metrics.relationshipCount
    },
    activity: {
      contributionsLast7d: insights.knowledgeNodes.filter(node => {
        const daysDiff = (Date.now() - node.timestamp.getTime()) / (1000 * 60 * 60 * 24);
        return daysDiff <= 7;
      }).length,
      contributionsLast30d: insights.knowledgeNodes.filter(node => {
        const daysDiff = (Date.now() - node.timestamp.getTime()) / (1000 * 60 * 60 * 24);
        return daysDiff <= 30;
      }).length,
      activityTrend: calculateAgentActivityTrend(insights.knowledgeNodes, 30)
    },
    collaboration: {
      connectedAgents: getConnectedAgents(agentId, allKnowledge, insights.relationships),
      knowledgeSharing: calculateKnowledgeSharing(insights.knowledgeNodes, allKnowledge),
      influenceScore: calculateInfluenceScore(insights.knowledgeNodes, insights.relationships)
    },
    quality: {
      highConfidenceContributions: insights.knowledgeNodes.filter(node => node.confidence > 0.8).length,
      lowConfidenceContributions: insights.knowledgeNodes.filter(node => node.confidence < 0.5).length,
      qualityTrend: calculateQualityTrend(insights.knowledgeNodes),
      topTags: getTopTags(insights.knowledgeNodes, 10)
    }
  };

  const response: ApiResponse<typeof agentAnalytics> = {
    success: true,
    data: agentAnalytics,
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.json(response);
}));

/**
 * @route GET /api/analytics/trends
 * @desc Get trend analysis across different time periods
 * @access Public
 */
router.get('/trends', asyncHandler(async (req: Request, res: Response) => {
  const period = req.query.period as string || 'daily';
  const days = parseInt(req.query.days as string) || 30;
  
  const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
  const allAgents = Array.from((agentMeshCore as any).agents.values()) as Agent[];
  const allKnowledge = Array.from((agentMeshCore as any).knowledgeGraph.values()) as KnowledgeNode[];

  const trends = {
    period,
    days,
    agentGrowth: calculateTimeSeries(allAgents, 'createdAt', period, days),
    knowledgeGrowth: calculateTimeSeries(allKnowledge, 'timestamp', period, days),
    confidenceTrends: calculateConfidenceTimeSeries(allKnowledge, period, days),
    activityTrends: calculateActivityTimeSeries(allAgents, period, days),
    frameworkAdoption: calculateFrameworkTrends(allAgents, period, days),
    predictions: {
      nextWeekGrowth: predictGrowth(allKnowledge, 7),
      nextMonthGrowth: predictGrowth(allKnowledge, 30),
      confidenceForecast: predictConfidenceTrend(allKnowledge, 14)
    }
  };

  const response: ApiResponse<typeof trends> = {
    success: true,
    data: trends,
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.json(response);
}));

// Helper functions for analytics calculations

function calculateConfidenceTrend(nodes: KnowledgeNode[]): string {
  if (nodes.length < 2) return 'stable';
  
  const sortedNodes = nodes.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  const recentNodes = sortedNodes.slice(-Math.min(10, sortedNodes.length));
  const olderNodes = sortedNodes.slice(0, Math.min(10, sortedNodes.length));
  
  const recentAvg = recentNodes.reduce((sum, node) => sum + node.confidence, 0) / recentNodes.length;
  const olderAvg = olderNodes.reduce((sum, node) => sum + node.confidence, 0) / olderNodes.length;
  
  const diff = recentAvg - olderAvg;
  if (diff > 0.05) return 'increasing';
  if (diff < -0.05) return 'decreasing';
  return 'stable';
}

function calculateActivityTrend(nodes: KnowledgeNode[], days: number): Array<{ date: string; count: number }> {
  const trend: Array<{ date: string; count: number }> = [];
  const now = new Date();
  
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const dateStr = date.toISOString().split('T')[0];
    const dayStart = new Date(date.setHours(0, 0, 0, 0));
    const dayEnd = new Date(date.setHours(23, 59, 59, 999));
    
    const count = nodes.filter(node => 
      node.timestamp >= dayStart && node.timestamp <= dayEnd
    ).length;
    
    trend.push({ date: dateStr, count });
  }
  
  return trend;
}

function calculateGrowthRate(knowledge: KnowledgeNode[], agents: Agent[]): {
  knowledgeGrowthRate: number;
  agentGrowthRate: number;
} {
  const now = new Date();
  const lastWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
  
  const knowledgeLastWeek = knowledge.filter(node => node.timestamp >= lastWeek).length;
  const knowledgeTwoWeeksAgo = knowledge.filter(node => 
    node.timestamp >= twoWeeksAgo && node.timestamp < lastWeek
  ).length;
  
  const agentsLastWeek = agents.filter(agent => agent.createdAt >= lastWeek).length;
  const agentsTwoWeeksAgo = agents.filter(agent => 
    agent.createdAt >= twoWeeksAgo && agent.createdAt < lastWeek
  ).length;
  
  return {
    knowledgeGrowthRate: knowledgeTwoWeeksAgo > 0 ? 
      ((knowledgeLastWeek - knowledgeTwoWeeksAgo) / knowledgeTwoWeeksAgo) * 100 : 0,
    agentGrowthRate: agentsTwoWeeksAgo > 0 ? 
      ((agentsLastWeek - agentsTwoWeeksAgo) / agentsTwoWeeksAgo) * 100 : 0
  };
}

function getMostActiveAgents(agents: Agent[], limit: number): Array<{
  agentId: string;
  name: string;
  contributions: number;
  lastActive: Date;
}> {
  return agents
    .sort((a, b) => b.knowledgeContributions - a.knowledgeContributions)
    .slice(0, limit)
    .map(agent => ({
      agentId: agent.id,
      name: agent.name,
      contributions: agent.knowledgeContributions,
      lastActive: agent.lastActive
    }));
}

function getHighestConfidenceAgents(agents: Agent[], knowledge: KnowledgeNode[], limit: number): Array<{
  agentId: string;
  name: string;
  averageConfidence: number;
  contributions: number;
}> {
  const agentConfidence = agents.map(agent => {
    const agentKnowledge = knowledge.filter(node => node.agentId === agent.id);
    const avgConfidence = agentKnowledge.length > 0 
      ? agentKnowledge.reduce((sum, node) => sum + node.confidence, 0) / agentKnowledge.length 
      : 0;
    
    return {
      agentId: agent.id,
      name: agent.name,
      averageConfidence: avgConfidence,
      contributions: agentKnowledge.length
    };
  });
  
  return agentConfidence
    .filter(item => item.contributions > 0)
    .sort((a, b) => b.averageConfidence - a.averageConfidence)
    .slice(0, limit);
}

function getMostConnectedNodes(nodes: KnowledgeNode[], edges: Map<string, any[]>, limit: number): Array<{
  nodeId: string;
  type: string;
  connections: number;
  confidence: number;
}> {
  const connectionCounts = new Map<string, number>();
  
  for (const [nodeId, nodeEdges] of edges.entries()) {
    connectionCounts.set(nodeId, nodeEdges.length);
  }
  
  return nodes
    .map(node => ({
      nodeId: node.id,
      type: node.type,
      connections: connectionCounts.get(node.id) || 0,
      confidence: node.confidence
    }))
    .sort((a, b) => b.connections - a.connections)
    .slice(0, limit);
}

async function runCustomAnalytics(agentMeshCore: AgentMeshCore, query: any): Promise<AnalyticsResult> {
  // Simplified custom analytics implementation
  const allNodes = Array.from((agentMeshCore as any).knowledgeGraph.values()) as KnowledgeNode[];
  
  let filteredData = allNodes;
  
  // Apply time range filter
  if (query.timeRange) {
    const start = new Date(query.timeRange.start);
    const end = new Date(query.timeRange.end);
    filteredData = filteredData.filter(node => 
      node.timestamp >= start && node.timestamp <= end
    );
  }
  
  // Apply other filters
  if (query.filters) {
    // Implementation would depend on specific filter types
  }
  
  const result: AnalyticsResult = {
    metric: query.metric,
    data: filteredData,
    aggregations: {},
    timeRange: query.timeRange ? {
      start: new Date(query.timeRange.start),
      end: new Date(query.timeRange.end)
    } : {
      start: new Date(0),
      end: new Date()
    },
    generatedAt: new Date()
  };
  
  return result;
}

function detectClusters(nodes: KnowledgeNode[], edges: any[]): Array<{
  id: string;
  size: number;
  density: number;
  avgConfidence: number;
  dominantType: string;
}> {
  // Simplified cluster detection - in production, use proper graph clustering algorithms
  const clusters: Array<{
    id: string;
    size: number;
    density: number;
    avgConfidence: number;
    dominantType: string;
  }> = [];
  
  // Group nodes by type as a simple clustering approach
  const typeGroups = new Map<string, KnowledgeNode[]>();
  
  for (const node of nodes) {
    if (!typeGroups.has(node.type)) {
      typeGroups.set(node.type, []);
    }
    typeGroups.get(node.type)!.push(node);
  }
  
  for (const [type, typeNodes] of typeGroups.entries()) {
    if (typeNodes.length >= 3) { // Minimum cluster size
      const avgConfidence = typeNodes.reduce((sum, node) => sum + node.confidence, 0) / typeNodes.length;
      
      clusters.push({
        id: `cluster_${type}`,
        size: typeNodes.length,
        density: 0.5, // Simplified calculation
        avgConfidence,
        dominantType: type
      });
    }
  }
  
  return clusters.sort((a, b) => b.size - a.size);
}

// Additional helper functions would be implemented here...
function calculateAgentActivityTrend(nodes: KnowledgeNode[], days: number): any[] { return []; }
function getConnectedAgents(agentId: string, knowledge: KnowledgeNode[], relationships: any[]): any[] { return []; }
function calculateKnowledgeSharing(agentNodes: KnowledgeNode[], allNodes: KnowledgeNode[]): number { return 0; }
function calculateInfluenceScore(nodes: KnowledgeNode[], relationships: any[]): number { return 0; }
function calculateQualityTrend(nodes: KnowledgeNode[]): string { return 'stable'; }
function getTopTags(nodes: KnowledgeNode[], limit: number): Array<{tag: string; count: number}> { return []; }
function calculateTimeSeries(items: any[], dateField: string, period: string, days: number): any[] { return []; }
function calculateConfidenceTimeSeries(nodes: KnowledgeNode[], period: string, days: number): any[] { return []; }
function calculateActivityTimeSeries(agents: Agent[], period: string, days: number): any[] { return []; }
function calculateFrameworkTrends(agents: Agent[], period: string, days: number): any[] { return []; }
function predictGrowth(nodes: KnowledgeNode[], days: number): number { return 0; }
function predictConfidenceTrend(nodes: KnowledgeNode[], days: number): any[] { return []; }

export default router;
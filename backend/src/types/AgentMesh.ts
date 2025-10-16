export interface Agent {
  id: string;
  name: string;
  framework: 'lyzr' | 'langchain' | 'crewai' | 'openai' | 'unknown';
  capabilities: AgentCapability[];
  privacyLevel: PrivacyLevel;
  status: 'active' | 'inactive' | 'suspended';
  metadata: Record<string, any>;
  createdAt: Date;
  lastActive: Date;
  knowledgeContributions: number;
  trustScore: number;
}

export interface AgentCapability {
  name: string;
  description?: string;
  category: string;
  confidence: number;
}

export enum PrivacyLevel {
  OPEN = 'open',
  RESTRICTED = 'restricted',
  PRIVATE = 'private'
}

export interface KnowledgeNode {
  id: string;
  agentId: string;
  type: string;
  content: any;
  confidence: number;
  timestamp: Date;
  tags: string[];
  metadata: Record<string, any>;
  relationships: string[];
  accessLevel: string;
}

export interface KnowledgeEdge {
  id: string;
  sourceId: string;
  targetId: string;
  type: string;
  weight: number;
  metadata: Record<string, any>;
}

export interface InsightData {
  type: string;
  data: any;
  confidence?: number;
  tags?: string[];
  metadata?: Record<string, any>;
}

export interface QueryResult {
  nodes: KnowledgeNode[];
  total: number;
  queryTime: number;
  metadata: {
    filters: any;
    pagination: {
      offset: number;
      limit: number;
    };
  };
}

export interface MeshMetrics {
  totalAgents: number;
  activeAgents: number;
  totalKnowledgeNodes: number;
  totalRelationships: number;
  averageConfidence: number;
  knowledgeTypes: string[];
  frameworkDistribution: Record<string, number>;
  privacyLevelDistribution: Record<string, number>;
  lastUpdated: Date;
}

export interface AgentRegistrationRequest {
  name?: string;
  framework: string;
  capabilities?: AgentCapability[];
  privacyLevel?: PrivacyLevel;
  metadata?: Record<string, any>;
}

export interface KnowledgeInsertionRequest {
  agentId: string;
  insight: InsightData;
}

export interface KnowledgeQueryRequest {
  type?: string;
  tags?: string[];
  agentId?: string;
  confidenceMin?: number;
  timeRange?: {
    start: string;
    end: string;
  };
  limit?: number;
  offset?: number;
}

export interface GovernanceRule {
  id: string;
  name: string;
  description: string;
  type: 'privacy' | 'access' | 'sharing' | 'retention';
  conditions: Record<string, any>;
  actions: Record<string, any>;
  priority: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AnalyticsQuery {
  metric: string;
  timeRange?: {
    start: string;
    end: string;
  };
  groupBy?: string[];
  filters?: Record<string, any>;
}

export interface AnalyticsResult {
  metric: string;
  data: any[];
  aggregations: Record<string, any>;
  timeRange: {
    start: Date;
    end: Date;
  };
  generatedAt: Date;
}

export interface AgentIntegrationConfig {
  framework: string;
  endpoint?: string;
  apiKey?: string;
  webhookUrl?: string;
  settings: Record<string, any>;
}

export interface MeshEvent {
  id: string;
  type: string;
  source: string;
  data: any;
  timestamp: Date;
  metadata?: Record<string, any>;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  metadata?: {
    timestamp: Date;
    requestId: string;
    version: string;
  };
}

export interface PaginatedResponse<T = any> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface WebSocketMessage {
  type: string;
  payload: any;
  timestamp: Date;
  id?: string;
}

export interface AgentConnection {
  agentId: string;
  socketId: string;
  connectedAt: Date;
  lastPing: Date;
  metadata: Record<string, any>;
}

export interface KnowledgeFilter {
  field: string;
  operator: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'nin' | 'contains' | 'regex';
  value: any;
}

export interface SimilaritySearch {
  content: any;
  threshold: number;
  limit: number;
  includeMetadata: boolean;
}

export interface EmbeddingVector {
  id: string;
  vector: number[];
  metadata: Record<string, any>;
}

export interface ClusterAnalysis {
  clusterId: string;
  nodes: string[];
  centroid: any;
  coherence: number;
  size: number;
  characteristics: Record<string, any>;
}

export interface TrendAnalysis {
  metric: string;
  trend: 'increasing' | 'decreasing' | 'stable' | 'volatile';
  confidence: number;
  dataPoints: Array<{
    timestamp: Date;
    value: number;
  }>;
  predictions?: Array<{
    timestamp: Date;
    value: number;
    confidence: number;
  }>;
}
import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../utils/logger';
import { DatabaseManager } from '../services/DatabaseManager';
import { RedisManager } from '../services/RedisManager';
import { 
  Agent, 
  KnowledgeNode, 
  KnowledgeEdge, 
  InsightData, 
  QueryResult,
  AgentCapability,
  PrivacyLevel,
  MeshMetrics
} from '../types/AgentMesh';

export class AgentMeshCore extends EventEmitter {
  private agents: Map<string, Agent> = new Map();
  private knowledgeGraph: Map<string, KnowledgeNode> = new Map();
  private edges: Map<string, KnowledgeEdge[]> = new Map();
  private isInitialized: boolean = false;

  constructor() {
    super();
    this.setMaxListeners(100); // Allow many agents to listen
  }

  async initialize(): Promise<void> {
    try {
      logger.info('Initializing AgentMesh Core...');
      
      // Load existing agents and knowledge from database
      await this.loadExistingData();
      
      // Set up event listeners
      this.setupEventListeners();
      
      this.isInitialized = true;
      logger.info('AgentMesh Core initialized successfully');
      
      this.emit('core:initialized');
    } catch (error) {
      logger.error('Failed to initialize AgentMesh Core:', error);
      throw error;
    }
  }

  async registerAgent(agentData: Partial<Agent>): Promise<Agent> {
    if (!this.isInitialized) {
      throw new Error('AgentMesh Core not initialized');
    }

    const agent: Agent = {
      id: agentData.id || uuidv4(),
      name: agentData.name || `Agent-${Date.now()}`,
      framework: agentData.framework || 'unknown',
      capabilities: agentData.capabilities || [],
      privacyLevel: agentData.privacyLevel || PrivacyLevel.RESTRICTED,
      status: 'active',
      metadata: agentData.metadata || {},
      createdAt: new Date(),
      lastActive: new Date(),
      knowledgeContributions: 0,
      trustScore: 1.0
    };

    // Store in memory and database
    this.agents.set(agent.id, agent);
    await DatabaseManager.saveAgent(agent);
    
    // Cache in Redis for quick access
    await RedisManager.setAgent(agent.id, agent);

    logger.info(`Agent registered: ${agent.id} (${agent.framework})`);
    this.emit('agent:registered', agent);

    return agent;
  }

  async insertKnowledge(agentId: string, insightData: InsightData): Promise<KnowledgeNode> {
    if (!this.isInitialized) {
      throw new Error('AgentMesh Core not initialized');
    }

    const agent = this.agents.get(agentId);
    if (!agent) {
      throw new Error(`Agent not found: ${agentId}`);
    }

    // Check privacy permissions
    if (!this.canShareKnowledge(agent, insightData)) {
      throw new Error('Knowledge sharing not permitted for this agent/insight combination');
    }

    const knowledgeNode: KnowledgeNode = {
      id: uuidv4(),
      agentId,
      type: insightData.type,
      content: insightData.data,
      confidence: insightData.confidence || 0.5,
      timestamp: new Date(),
      tags: insightData.tags || [],
      metadata: insightData.metadata || {},
      relationships: [],
      accessLevel: this.determineAccessLevel(agent, insightData)
    };

    // Store in knowledge graph
    this.knowledgeGraph.set(knowledgeNode.id, knowledgeNode);
    
    // Find and create relationships with existing knowledge
    await this.createKnowledgeRelationships(knowledgeNode);
    
    // Store in database
    await DatabaseManager.saveKnowledgeNode(knowledgeNode);
    
    // Update agent statistics
    agent.knowledgeContributions++;
    agent.lastActive = new Date();
    this.agents.set(agentId, agent);
    await DatabaseManager.updateAgent(agent);

    logger.info(`Knowledge inserted: ${knowledgeNode.id} by agent ${agentId}`);
    this.emit('knowledge:inserted', knowledgeNode, agent);

    return knowledgeNode;
  }

  async queryKnowledge(query: {
    type?: string;
    tags?: string[];
    agentId?: string;
    confidenceMin?: number;
    timeRange?: { start: Date; end: Date };
    limit?: number;
    offset?: number;
  }): Promise<QueryResult> {
    if (!this.isInitialized) {
      throw new Error('AgentMesh Core not initialized');
    }

    const startTime = Date.now();
    let results: KnowledgeNode[] = Array.from(this.knowledgeGraph.values());

    // Apply filters
    if (query.type) {
      results = results.filter(node => node.type === query.type);
    }

    if (query.agentId) {
      results = results.filter(node => node.agentId === query.agentId);
    }

    if (query.confidenceMin !== undefined) {
      results = results.filter(node => node.confidence >= query.confidenceMin!);
    }

    if (query.tags && query.tags.length > 0) {
      results = results.filter(node => 
        query.tags!.some(tag => node.tags.includes(tag))
      );
    }

    if (query.timeRange) {
      results = results.filter(node => 
        node.timestamp >= query.timeRange!.start && 
        node.timestamp <= query.timeRange!.end
      );
    }

    // Sort by confidence and timestamp
    results.sort((a, b) => {
      if (a.confidence !== b.confidence) {
        return b.confidence - a.confidence;
      }
      return b.timestamp.getTime() - a.timestamp.getTime();
    });

    // Apply pagination
    const offset = query.offset || 0;
    const limit = query.limit || 50;
    const paginatedResults = results.slice(offset, offset + limit);

    const queryTime = Date.now() - startTime;

    const result: QueryResult = {
      nodes: paginatedResults,
      total: results.length,
      queryTime,
      metadata: {
        filters: query,
        pagination: { offset, limit }
      }
    };

    logger.info(`Knowledge query executed: ${paginatedResults.length}/${results.length} results in ${queryTime}ms`);
    this.emit('knowledge:queried', result);

    return result;
  }

  async getAgentInsights(agentId: string): Promise<{
    agent: Agent;
    knowledgeNodes: KnowledgeNode[];
    relationships: KnowledgeEdge[];
    metrics: any;
  }> {
    const agent = this.agents.get(agentId);
    if (!agent) {
      throw new Error(`Agent not found: ${agentId}`);
    }

    const knowledgeNodes = Array.from(this.knowledgeGraph.values())
      .filter(node => node.agentId === agentId);

    const relationships = this.getAgentRelationships(agentId);

    const metrics = {
      totalContributions: knowledgeNodes.length,
      averageConfidence: knowledgeNodes.reduce((sum, node) => sum + node.confidence, 0) / knowledgeNodes.length || 0,
      knowledgeTypes: [...new Set(knowledgeNodes.map(node => node.type))],
      relationshipCount: relationships.length,
      trustScore: agent.trustScore
    };

    return {
      agent,
      knowledgeNodes,
      relationships,
      metrics
    };
  }

  async getMeshMetrics(): Promise<MeshMetrics> {
    const agents = Array.from(this.agents.values());
    const knowledgeNodes = Array.from(this.knowledgeGraph.values());
    const totalEdges = Array.from(this.edges.values()).reduce((sum, edges) => sum + edges.length, 0);

    return {
      totalAgents: agents.length,
      activeAgents: agents.filter(agent => agent.status === 'active').length,
      totalKnowledgeNodes: knowledgeNodes.length,
      totalRelationships: totalEdges,
      averageConfidence: knowledgeNodes.reduce((sum, node) => sum + node.confidence, 0) / knowledgeNodes.length || 0,
      knowledgeTypes: [...new Set(knowledgeNodes.map(node => node.type))],
      frameworkDistribution: this.getFrameworkDistribution(),
      privacyLevelDistribution: this.getPrivacyLevelDistribution(),
      lastUpdated: new Date()
    };
  }

  private async loadExistingData(): Promise<void> {
    try {
      // Load agents
      const agents = await DatabaseManager.getAllAgents();
      agents.forEach((agent: Agent) => {
        this.agents.set(agent.id, agent);
      });

      // Load knowledge nodes
      const knowledgeNodes = await DatabaseManager.getAllKnowledgeNodes();
      knowledgeNodes.forEach((node: KnowledgeNode) => {
        this.knowledgeGraph.set(node.id, node);
      });

      // Load relationships
      const edges = await DatabaseManager.getAllKnowledgeEdges();
      edges.forEach((edge: KnowledgeEdge) => {
        if (!this.edges.has(edge.sourceId)) {
          this.edges.set(edge.sourceId, []);
        }
        this.edges.get(edge.sourceId)!.push(edge);
      });

      logger.info(`Loaded ${agents.length} agents, ${knowledgeNodes.length} knowledge nodes, ${edges.length} relationships`);
    } catch (error) {
      logger.error('Failed to load existing data:', error);
      throw error;
    }
  }

  private setupEventListeners(): void {
    this.on('knowledge:inserted', async (node: KnowledgeNode) => {
      // Update real-time analytics
      await RedisManager.incrementCounter('knowledge:total');
      await RedisManager.incrementCounter(`knowledge:type:${node.type}`);
    });

    this.on('agent:registered', async (agent: Agent) => {
      await RedisManager.incrementCounter('agents:total');
      await RedisManager.incrementCounter(`agents:framework:${agent.framework}`);
    });
  }

  private canShareKnowledge(agent: Agent, insight: InsightData): boolean {
    // Implement privacy rules based on agent privacy level and insight sensitivity
    if (agent.privacyLevel === PrivacyLevel.OPEN) {
      return true;
    }

    if (agent.privacyLevel === PrivacyLevel.RESTRICTED) {
      // Check if insight is marked as shareable
      return insight.metadata?.shareable === true;
    }

    if (agent.privacyLevel === PrivacyLevel.PRIVATE) {
      return false;
    }

    return false;
  }

  private determineAccessLevel(agent: Agent, insight: InsightData): string {
    if (agent.privacyLevel === PrivacyLevel.OPEN) {
      return 'public';
    }
    if (agent.privacyLevel === PrivacyLevel.RESTRICTED) {
      return 'restricted';
    }
    return 'private';
  }

  private async createKnowledgeRelationships(newNode: KnowledgeNode): Promise<void> {
    // Find related knowledge nodes based on content similarity, tags, and type
    const relatedNodes = Array.from(this.knowledgeGraph.values())
      .filter(node => node.id !== newNode.id)
      .filter(node => this.calculateSimilarity(newNode, node) > 0.7);

    for (const relatedNode of relatedNodes) {
      const edge: KnowledgeEdge = {
        id: uuidv4(),
        sourceId: newNode.id,
        targetId: relatedNode.id,
        type: 'similarity',
        weight: this.calculateSimilarity(newNode, relatedNode),
        metadata: {
          createdAt: new Date(),
          reason: 'content_similarity'
        }
      };

      if (!this.edges.has(newNode.id)) {
        this.edges.set(newNode.id, []);
      }
      this.edges.get(newNode.id)!.push(edge);

      await DatabaseManager.saveKnowledgeEdge(edge);
    }
  }

  private calculateSimilarity(node1: KnowledgeNode, node2: KnowledgeNode): number {
    let similarity = 0;

    // Type similarity
    if (node1.type === node2.type) {
      similarity += 0.3;
    }

    // Tag similarity
    const commonTags = node1.tags.filter((tag: string) => node2.tags.includes(tag));
    const tagSimilarity = commonTags.length / Math.max(node1.tags.length, node2.tags.length, 1);
    similarity += tagSimilarity * 0.4;

    // Content similarity (simplified - in production, use embeddings)
    const content1 = JSON.stringify(node1.content).toLowerCase();
    const content2 = JSON.stringify(node2.content).toLowerCase();
    const contentSimilarity = this.calculateTextSimilarity(content1, content2);
    similarity += contentSimilarity * 0.3;

    return Math.min(similarity, 1.0);
  }

  private calculateTextSimilarity(text1: string, text2: string): number {
    // Simple Jaccard similarity - in production, use more sophisticated methods
    const words1 = new Set(text1.split(/\s+/));
    const words2 = new Set(text2.split(/\s+/));
    
    const intersection = new Set([...words1].filter(word => words2.has(word)));
    const union = new Set([...words1, ...words2]);
    
    return intersection.size / union.size;
  }

  private getAgentRelationships(agentId: string): KnowledgeEdge[] {
    const agentNodes = Array.from(this.knowledgeGraph.values())
      .filter(node => node.agentId === agentId)
      .map(node => node.id);

    const relationships: KnowledgeEdge[] = [];
    
    for (const nodeId of agentNodes) {
      const edges = this.edges.get(nodeId) || [];
      relationships.push(...edges);
    }

    return relationships;
  }

  private getFrameworkDistribution(): Record<string, number> {
    const distribution: Record<string, number> = {};
    
    for (const agent of this.agents.values()) {
      distribution[agent.framework] = (distribution[agent.framework] || 0) + 1;
    }

    return distribution;
  }

  private getPrivacyLevelDistribution(): Record<string, number> {
    const distribution: Record<string, number> = {};
    
    for (const agent of this.agents.values()) {
      distribution[agent.privacyLevel] = (distribution[agent.privacyLevel] || 0) + 1;
    }

    return distribution;
  }

  async shutdown(): Promise<void> {
    logger.info('Shutting down AgentMesh Core...');
    this.removeAllListeners();
    this.agents.clear();
    this.knowledgeGraph.clear();
    this.edges.clear();
    this.isInitialized = false;
    logger.info('AgentMesh Core shutdown complete');
  }
}
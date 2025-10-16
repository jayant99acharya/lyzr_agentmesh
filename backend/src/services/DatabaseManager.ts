import neo4j, { Driver, Session, Result } from 'neo4j-driver';
import { logger } from '../utils/logger';
import { Agent, KnowledgeNode, KnowledgeEdge } from '../types/AgentMesh';

export class DatabaseManager {
  private static driver: Driver;
  private static isConnected: boolean = false;

  static async initialize(): Promise<void> {
    try {
      const uri = process.env.NEO4J_URI || 'bolt://localhost:7687';
      const username = process.env.NEO4J_USERNAME || 'neo4j';
      const password = process.env.NEO4J_PASSWORD || 'password';

      this.driver = neo4j.driver(uri, neo4j.auth.basic(username, password), {
        maxConnectionLifetime: 3 * 60 * 60 * 1000, // 3 hours
        maxConnectionPoolSize: 50,
        connectionAcquisitionTimeout: 2 * 60 * 1000, // 2 minutes
        disableLosslessIntegers: true
      });

      // Test connection
      const session = this.driver.session();
      await session.run('RETURN 1');
      await session.close();

      // Create indexes and constraints
      await this.createIndexesAndConstraints();

      this.isConnected = true;
      logger.info('Neo4j database connection established');
    } catch (error) {
      logger.error('Failed to connect to Neo4j database:', error);
      throw error;
    }
  }

  static async close(): Promise<void> {
    if (this.driver) {
      await this.driver.close();
      this.isConnected = false;
      logger.info('Neo4j database connection closed');
    }
  }

  static getSession(): Session {
    if (!this.isConnected || !this.driver) {
      throw new Error('Database not connected');
    }
    return this.driver.session();
  }

  private static async createIndexesAndConstraints(): Promise<void> {
    const session = this.getSession();
    
    try {
      // Agent constraints and indexes
      await session.run('CREATE CONSTRAINT agent_id_unique IF NOT EXISTS FOR (a:Agent) REQUIRE a.id IS UNIQUE');
      await session.run('CREATE INDEX agent_framework IF NOT EXISTS FOR (a:Agent) ON (a.framework)');
      await session.run('CREATE INDEX agent_status IF NOT EXISTS FOR (a:Agent) ON (a.status)');
      await session.run('CREATE INDEX agent_privacy_level IF NOT EXISTS FOR (a:Agent) ON (a.privacyLevel)');

      // Knowledge node constraints and indexes
      await session.run('CREATE CONSTRAINT knowledge_id_unique IF NOT EXISTS FOR (k:Knowledge) REQUIRE k.id IS UNIQUE');
      await session.run('CREATE INDEX knowledge_type IF NOT EXISTS FOR (k:Knowledge) ON (k.type)');
      await session.run('CREATE INDEX knowledge_agent_id IF NOT EXISTS FOR (k:Knowledge) ON (k.agentId)');
      await session.run('CREATE INDEX knowledge_timestamp IF NOT EXISTS FOR (k:Knowledge) ON (k.timestamp)');
      await session.run('CREATE INDEX knowledge_confidence IF NOT EXISTS FOR (k:Knowledge) ON (k.confidence)');
      await session.run('CREATE INDEX knowledge_tags IF NOT EXISTS FOR (k:Knowledge) ON (k.tags)');

      logger.info('Database indexes and constraints created');
    } catch (error) {
      logger.error('Failed to create database indexes:', error);
      throw error;
    } finally {
      await session.close();
    }
  }

  static async saveAgent(agent: Agent): Promise<void> {
    const session = this.getSession();
    
    try {
      const query = `
        MERGE (a:Agent {id: $id})
        SET a.name = $name,
            a.framework = $framework,
            a.capabilities = $capabilities,
            a.privacyLevel = $privacyLevel,
            a.status = $status,
            a.metadata = $metadata,
            a.createdAt = datetime($createdAt),
            a.lastActive = datetime($lastActive),
            a.knowledgeContributions = $knowledgeContributions,
            a.trustScore = $trustScore
        RETURN a
      `;

      await session.run(query, {
        id: agent.id,
        name: agent.name,
        framework: agent.framework,
        capabilities: JSON.stringify(agent.capabilities),
        privacyLevel: agent.privacyLevel,
        status: agent.status,
        metadata: JSON.stringify(agent.metadata),
        createdAt: agent.createdAt.toISOString(),
        lastActive: agent.lastActive.toISOString(),
        knowledgeContributions: agent.knowledgeContributions,
        trustScore: agent.trustScore
      });

      logger.debug(`Agent saved to database: ${agent.id}`);
    } catch (error) {
      logger.error(`Failed to save agent ${agent.id}:`, error);
      throw error;
    } finally {
      await session.close();
    }
  }

  static async updateAgent(agent: Agent): Promise<void> {
    await this.saveAgent(agent); // MERGE handles both create and update
  }

  static async getAgent(agentId: string): Promise<Agent | null> {
    const session = this.getSession();
    
    try {
      const query = `
        MATCH (a:Agent {id: $agentId})
        RETURN a
      `;

      const result = await session.run(query, { agentId });
      
      if (result.records.length === 0) {
        return null;
      }

      const record = result.records[0];
      const agentNode = record.get('a').properties;

      return {
        id: agentNode.id,
        name: agentNode.name,
        framework: agentNode.framework,
        capabilities: JSON.parse(agentNode.capabilities || '[]'),
        privacyLevel: agentNode.privacyLevel,
        status: agentNode.status,
        metadata: JSON.parse(agentNode.metadata || '{}'),
        createdAt: new Date(agentNode.createdAt),
        lastActive: new Date(agentNode.lastActive),
        knowledgeContributions: agentNode.knowledgeContributions,
        trustScore: agentNode.trustScore
      };
    } catch (error) {
      logger.error(`Failed to get agent ${agentId}:`, error);
      throw error;
    } finally {
      await session.close();
    }
  }

  static async getAllAgents(): Promise<Agent[]> {
    const session = this.getSession();
    
    try {
      const query = `
        MATCH (a:Agent)
        RETURN a
        ORDER BY a.createdAt DESC
      `;

      const result = await session.run(query);
      
      return result.records.map(record => {
        const agentNode = record.get('a').properties;
        return {
          id: agentNode.id,
          name: agentNode.name,
          framework: agentNode.framework,
          capabilities: JSON.parse(agentNode.capabilities || '[]'),
          privacyLevel: agentNode.privacyLevel,
          status: agentNode.status,
          metadata: JSON.parse(agentNode.metadata || '{}'),
          createdAt: new Date(agentNode.createdAt),
          lastActive: new Date(agentNode.lastActive),
          knowledgeContributions: agentNode.knowledgeContributions,
          trustScore: agentNode.trustScore
        };
      });
    } catch (error) {
      logger.error('Failed to get all agents:', error);
      throw error;
    } finally {
      await session.close();
    }
  }

  static async saveKnowledgeNode(node: KnowledgeNode): Promise<void> {
    const session = this.getSession();
    
    try {
      const query = `
        MERGE (k:Knowledge {id: $id})
        SET k.agentId = $agentId,
            k.type = $type,
            k.content = $content,
            k.confidence = $confidence,
            k.timestamp = datetime($timestamp),
            k.tags = $tags,
            k.metadata = $metadata,
            k.relationships = $relationships,
            k.accessLevel = $accessLevel
        WITH k
        MATCH (a:Agent {id: $agentId})
        MERGE (a)-[:CONTRIBUTED]->(k)
        RETURN k
      `;

      await session.run(query, {
        id: node.id,
        agentId: node.agentId,
        type: node.type,
        content: JSON.stringify(node.content),
        confidence: node.confidence,
        timestamp: node.timestamp.toISOString(),
        tags: node.tags,
        metadata: JSON.stringify(node.metadata),
        relationships: node.relationships,
        accessLevel: node.accessLevel
      });

      logger.debug(`Knowledge node saved to database: ${node.id}`);
    } catch (error) {
      logger.error(`Failed to save knowledge node ${node.id}:`, error);
      throw error;
    } finally {
      await session.close();
    }
  }

  static async getKnowledgeNode(nodeId: string): Promise<KnowledgeNode | null> {
    const session = this.getSession();
    
    try {
      const query = `
        MATCH (k:Knowledge {id: $nodeId})
        RETURN k
      `;

      const result = await session.run(query, { nodeId });
      
      if (result.records.length === 0) {
        return null;
      }

      const record = result.records[0];
      const knowledgeNode = record.get('k').properties;

      return {
        id: knowledgeNode.id,
        agentId: knowledgeNode.agentId,
        type: knowledgeNode.type,
        content: JSON.parse(knowledgeNode.content),
        confidence: knowledgeNode.confidence,
        timestamp: new Date(knowledgeNode.timestamp),
        tags: knowledgeNode.tags || [],
        metadata: JSON.parse(knowledgeNode.metadata || '{}'),
        relationships: knowledgeNode.relationships || [],
        accessLevel: knowledgeNode.accessLevel
      };
    } catch (error) {
      logger.error(`Failed to get knowledge node ${nodeId}:`, error);
      throw error;
    } finally {
      await session.close();
    }
  }

  static async getAllKnowledgeNodes(): Promise<KnowledgeNode[]> {
    const session = this.getSession();
    
    try {
      const query = `
        MATCH (k:Knowledge)
        RETURN k
        ORDER BY k.timestamp DESC
      `;

      const result = await session.run(query);
      
      return result.records.map(record => {
        const knowledgeNode = record.get('k').properties;
        return {
          id: knowledgeNode.id,
          agentId: knowledgeNode.agentId,
          type: knowledgeNode.type,
          content: JSON.parse(knowledgeNode.content),
          confidence: knowledgeNode.confidence,
          timestamp: new Date(knowledgeNode.timestamp),
          tags: knowledgeNode.tags || [],
          metadata: JSON.parse(knowledgeNode.metadata || '{}'),
          relationships: knowledgeNode.relationships || [],
          accessLevel: knowledgeNode.accessLevel
        };
      });
    } catch (error) {
      logger.error('Failed to get all knowledge nodes:', error);
      throw error;
    } finally {
      await session.close();
    }
  }

  static async saveKnowledgeEdge(edge: KnowledgeEdge): Promise<void> {
    const session = this.getSession();
    
    try {
      const query = `
        MATCH (source:Knowledge {id: $sourceId})
        MATCH (target:Knowledge {id: $targetId})
        MERGE (source)-[r:RELATES_TO {id: $id}]->(target)
        SET r.type = $type,
            r.weight = $weight,
            r.metadata = $metadata
        RETURN r
      `;

      await session.run(query, {
        id: edge.id,
        sourceId: edge.sourceId,
        targetId: edge.targetId,
        type: edge.type,
        weight: edge.weight,
        metadata: JSON.stringify(edge.metadata)
      });

      logger.debug(`Knowledge edge saved to database: ${edge.id}`);
    } catch (error) {
      logger.error(`Failed to save knowledge edge ${edge.id}:`, error);
      throw error;
    } finally {
      await session.close();
    }
  }

  static async getAllKnowledgeEdges(): Promise<KnowledgeEdge[]> {
    const session = this.getSession();
    
    try {
      const query = `
        MATCH (source:Knowledge)-[r:RELATES_TO]->(target:Knowledge)
        RETURN r, source.id as sourceId, target.id as targetId
      `;

      const result = await session.run(query);
      
      return result.records.map(record => {
        const relationship = record.get('r').properties;
        return {
          id: relationship.id,
          sourceId: record.get('sourceId'),
          targetId: record.get('targetId'),
          type: relationship.type,
          weight: relationship.weight,
          metadata: JSON.parse(relationship.metadata || '{}')
        };
      });
    } catch (error) {
      logger.error('Failed to get all knowledge edges:', error);
      throw error;
    } finally {
      await session.close();
    }
  }

  static async queryKnowledgeByFilters(filters: any): Promise<KnowledgeNode[]> {
    const session = this.getSession();
    
    try {
      let query = 'MATCH (k:Knowledge) WHERE 1=1';
      const params: any = {};

      if (filters.type) {
        query += ' AND k.type = $type';
        params.type = filters.type;
      }

      if (filters.agentId) {
        query += ' AND k.agentId = $agentId';
        params.agentId = filters.agentId;
      }

      if (filters.confidenceMin) {
        query += ' AND k.confidence >= $confidenceMin';
        params.confidenceMin = filters.confidenceMin;
      }

      if (filters.tags && filters.tags.length > 0) {
        query += ' AND ANY(tag IN $tags WHERE tag IN k.tags)';
        params.tags = filters.tags;
      }

      if (filters.timeRange) {
        query += ' AND k.timestamp >= datetime($startTime) AND k.timestamp <= datetime($endTime)';
        params.startTime = filters.timeRange.start;
        params.endTime = filters.timeRange.end;
      }

      query += ' RETURN k ORDER BY k.confidence DESC, k.timestamp DESC';

      if (filters.limit) {
        query += ' LIMIT $limit';
        params.limit = filters.limit;
      }

      if (filters.offset) {
        query += ' SKIP $offset';
        params.offset = filters.offset;
      }

      const result = await session.run(query, params);
      
      return result.records.map(record => {
        const knowledgeNode = record.get('k').properties;
        return {
          id: knowledgeNode.id,
          agentId: knowledgeNode.agentId,
          type: knowledgeNode.type,
          content: JSON.parse(knowledgeNode.content),
          confidence: knowledgeNode.confidence,
          timestamp: new Date(knowledgeNode.timestamp),
          tags: knowledgeNode.tags || [],
          metadata: JSON.parse(knowledgeNode.metadata || '{}'),
          relationships: knowledgeNode.relationships || [],
          accessLevel: knowledgeNode.accessLevel
        };
      });
    } catch (error) {
      logger.error('Failed to query knowledge by filters:', error);
      throw error;
    } finally {
      await session.close();
    }
  }

  static async getAgentKnowledgeGraph(agentId: string): Promise<{
    nodes: KnowledgeNode[];
    edges: KnowledgeEdge[];
  }> {
    const session = this.getSession();
    
    try {
      // Get all knowledge nodes for the agent
      const nodesQuery = `
        MATCH (k:Knowledge {agentId: $agentId})
        RETURN k
      `;

      const nodesResult = await session.run(nodesQuery, { agentId });
      const nodes = nodesResult.records.map(record => {
        const knowledgeNode = record.get('k').properties;
        return {
          id: knowledgeNode.id,
          agentId: knowledgeNode.agentId,
          type: knowledgeNode.type,
          content: JSON.parse(knowledgeNode.content),
          confidence: knowledgeNode.confidence,
          timestamp: new Date(knowledgeNode.timestamp),
          tags: knowledgeNode.tags || [],
          metadata: JSON.parse(knowledgeNode.metadata || '{}'),
          relationships: knowledgeNode.relationships || [],
          accessLevel: knowledgeNode.accessLevel
        };
      });

      // Get all relationships between these nodes
      const nodeIds = nodes.map(node => node.id);
      
      if (nodeIds.length === 0) {
        return { nodes: [], edges: [] };
      }

      const edgesQuery = `
        MATCH (source:Knowledge)-[r:RELATES_TO]->(target:Knowledge)
        WHERE source.id IN $nodeIds AND target.id IN $nodeIds
        RETURN r, source.id as sourceId, target.id as targetId
      `;

      const edgesResult = await session.run(edgesQuery, { nodeIds });
      const edges = edgesResult.records.map(record => {
        const relationship = record.get('r').properties;
        return {
          id: relationship.id,
          sourceId: record.get('sourceId'),
          targetId: record.get('targetId'),
          type: relationship.type,
          weight: relationship.weight,
          metadata: JSON.parse(relationship.metadata || '{}')
        };
      });

      return { nodes, edges };
    } catch (error) {
      logger.error(`Failed to get agent knowledge graph for ${agentId}:`, error);
      throw error;
    } finally {
      await session.close();
    }
  }
}
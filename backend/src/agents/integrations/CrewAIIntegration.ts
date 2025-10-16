import { AgentIntegration, AgentIntegrationLayer } from '../AgentIntegrationLayer';
import { Agent, InsightData, AgentIntegrationConfig, PrivacyLevel } from '../../types/AgentMesh';
import { logger } from '../../utils/logger';
import { v4 as uuidv4 } from 'uuid';

export class CrewAIIntegration implements AgentIntegration {
  public framework = 'crewai';
  private config: AgentIntegrationConfig | null = null;
  private integrationLayer: AgentIntegrationLayer;
  private connectedAgents: Map<string, any> = new Map();

  constructor(integrationLayer: AgentIntegrationLayer) {
    this.integrationLayer = integrationLayer;
  }

  async initialize(config: AgentIntegrationConfig): Promise<void> {
    try {
      this.config = config;
      logger.info('CrewAI integration initialized');
    } catch (error) {
      logger.error('Failed to initialize CrewAI integration:', error);
      throw error;
    }
  }

  async registerAgent(agentData: any): Promise<Agent> {
    try {
      const agent: Agent = {
        id: agentData.id || uuidv4(),
        name: agentData.name || `CrewAI-Agent-${Date.now()}`,
        framework: 'crewai',
        capabilities: agentData.capabilities || [],
        privacyLevel: agentData.privacyLevel || PrivacyLevel.RESTRICTED,
        status: 'active',
        metadata: {
          crewConfig: agentData.config,
          role: agentData.role,
          goal: agentData.goal,
          backstory: agentData.backstory,
          ...agentData.metadata
        },
        createdAt: new Date(),
        lastActive: new Date(),
        knowledgeContributions: 0,
        trustScore: 1.0
      };

      this.connectedAgents.set(agent.id, { agent, connectionTime: new Date() });
      logger.info(`CrewAI agent registered: ${agent.id}`);
      return agent;
    } catch (error) {
      logger.error('Failed to register CrewAI agent:', error);
      throw error;
    }
  }

  async handleInsight(agentId: string, insight: InsightData): Promise<void> {
    try {
      const processedInsight = {
        ...insight,
        metadata: {
          ...insight.metadata,
          framework: 'crewai',
          processedAt: new Date().toISOString()
        }
      };
      
      this.integrationLayer.emitInsight(agentId, processedInsight);
      logger.debug(`CrewAI insight processed for agent ${agentId}`);
    } catch (error) {
      logger.error(`Failed to handle CrewAI insight for agent ${agentId}:`, error);
      throw error;
    }
  }

  async sendMessage(agentId: string, message: any): Promise<any> {
    try {
      const response = {
        success: true,
        messageId: uuidv4(),
        timestamp: new Date().toISOString(),
        agentResponse: `CrewAI agent ${agentId} received message`,
        data: message
      };
      return response;
    } catch (error) {
      logger.error(`Failed to send message to CrewAI agent ${agentId}:`, error);
      throw error;
    }
  }

  async getAgentStatus(agentId: string): Promise<string> {
    const agentConnection = this.connectedAgents.get(agentId);
    return agentConnection ? 'active' : 'inactive';
  }

  async shutdown(): Promise<void> {
    logger.info('Shutting down CrewAI integration...');
    this.connectedAgents.clear();
    this.config = null;
    logger.info('CrewAI integration shutdown complete');
  }
}
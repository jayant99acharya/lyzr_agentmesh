import { AgentIntegration, AgentIntegrationLayer } from '../AgentIntegrationLayer';
import { Agent, InsightData, AgentIntegrationConfig, PrivacyLevel } from '../../types/AgentMesh';
import { logger } from '../../utils/logger';
import { v4 as uuidv4 } from 'uuid';

export class OpenAIIntegration implements AgentIntegration {
  public framework = 'openai';
  private config: AgentIntegrationConfig | null = null;
  private integrationLayer: AgentIntegrationLayer;
  private connectedAgents: Map<string, any> = new Map();

  constructor(integrationLayer: AgentIntegrationLayer) {
    this.integrationLayer = integrationLayer;
  }

  async initialize(config: AgentIntegrationConfig): Promise<void> {
    try {
      this.config = config;
      logger.info('OpenAI integration initialized');
    } catch (error) {
      logger.error('Failed to initialize OpenAI integration:', error);
      throw error;
    }
  }

  async registerAgent(agentData: any): Promise<Agent> {
    try {
      const agent: Agent = {
        id: agentData.id || uuidv4(),
        name: agentData.name || `OpenAI-Agent-${Date.now()}`,
        framework: 'openai',
        capabilities: agentData.capabilities || [],
        privacyLevel: agentData.privacyLevel || PrivacyLevel.RESTRICTED,
        status: 'active',
        metadata: {
          openaiConfig: agentData.config,
          model: agentData.model || 'gpt-4',
          assistantId: agentData.assistantId,
          ...agentData.metadata
        },
        createdAt: new Date(),
        lastActive: new Date(),
        knowledgeContributions: 0,
        trustScore: 1.0
      };

      this.connectedAgents.set(agent.id, { agent, connectionTime: new Date() });
      logger.info(`OpenAI agent registered: ${agent.id}`);
      return agent;
    } catch (error) {
      logger.error('Failed to register OpenAI agent:', error);
      throw error;
    }
  }

  async handleInsight(agentId: string, insight: InsightData): Promise<void> {
    try {
      const processedInsight = {
        ...insight,
        metadata: {
          ...insight.metadata,
          framework: 'openai',
          processedAt: new Date().toISOString()
        }
      };
      
      this.integrationLayer.emitInsight(agentId, processedInsight);
      logger.debug(`OpenAI insight processed for agent ${agentId}`);
    } catch (error) {
      logger.error(`Failed to handle OpenAI insight for agent ${agentId}:`, error);
      throw error;
    }
  }

  async sendMessage(agentId: string, message: any): Promise<any> {
    try {
      const response = {
        success: true,
        messageId: uuidv4(),
        timestamp: new Date().toISOString(),
        agentResponse: `OpenAI agent ${agentId} received message`,
        data: message
      };
      return response;
    } catch (error) {
      logger.error(`Failed to send message to OpenAI agent ${agentId}:`, error);
      throw error;
    }
  }

  async getAgentStatus(agentId: string): Promise<string> {
    const agentConnection = this.connectedAgents.get(agentId);
    return agentConnection ? 'active' : 'inactive';
  }

  async shutdown(): Promise<void> {
    logger.info('Shutting down OpenAI integration...');
    this.connectedAgents.clear();
    this.config = null;
    logger.info('OpenAI integration shutdown complete');
  }
}
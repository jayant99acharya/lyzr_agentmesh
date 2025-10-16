import { EventEmitter } from 'events';
import { logger } from '../utils/logger';
import { AgentMeshCore } from '../core/AgentMeshCore';
import { Agent, InsightData, AgentIntegrationConfig } from '../types/AgentMesh';
import { LyzrIntegration } from './integrations/LyzrIntegration';
import { LangChainIntegration } from './integrations/LangChainIntegration';
import { CrewAIIntegration } from './integrations/CrewAIIntegration';
import { OpenAIIntegration } from './integrations/OpenAIIntegration';

export interface AgentIntegration {
  framework: string;
  initialize(config: AgentIntegrationConfig): Promise<void>;
  registerAgent(agentData: any): Promise<Agent>;
  handleInsight(agentId: string, insight: InsightData): Promise<void>;
  sendMessage(agentId: string, message: any): Promise<any>;
  getAgentStatus(agentId: string): Promise<string>;
  shutdown(): Promise<void>;
}

export class AgentIntegrationLayer extends EventEmitter {
  private integrations: Map<string, AgentIntegration> = new Map();
  private agentMeshCore: AgentMeshCore;
  private isInitialized: boolean = false;

  constructor(agentMeshCore: AgentMeshCore) {
    super();
    this.agentMeshCore = agentMeshCore;
    this.setupIntegrations();
  }

  private setupIntegrations(): void {
    // Register all supported integrations
    this.integrations.set('lyzr', new LyzrIntegration(this));
    this.integrations.set('langchain', new LangChainIntegration(this));
    this.integrations.set('crewai', new CrewAIIntegration(this));
    this.integrations.set('openai', new OpenAIIntegration(this));
  }

  async initialize(): Promise<void> {
    try {
      logger.info('Initializing Agent Integration Layer...');

      // Initialize all integrations
      for (const [framework, integration] of this.integrations.entries()) {
        try {
          await integration.initialize({
            framework,
            settings: this.getFrameworkSettings(framework)
          });
          logger.info(`${framework} integration initialized`);
        } catch (error) {
          logger.error(`Failed to initialize ${framework} integration:`, error);
        }
      }

      this.setupEventHandlers();
      this.isInitialized = true;
      
      logger.info('Agent Integration Layer initialized successfully');
      this.emit('initialized');
    } catch (error) {
      logger.error('Failed to initialize Agent Integration Layer:', error);
      throw error;
    }
  }

  private setupEventHandlers(): void {
    // Listen for insights from agents
    this.on('agent:insight', async (agentId: string, insight: InsightData) => {
      try {
        await this.agentMeshCore.insertKnowledge(agentId, insight);
        logger.debug(`Insight processed from agent ${agentId}`);
      } catch (error) {
        logger.error(`Failed to process insight from agent ${agentId}:`, error);
      }
    });

    // Listen for agent status changes
    this.on('agent:status_change', async (agentId: string, status: string) => {
      try {
        // Update agent status in the mesh
        const agent = (this.agentMeshCore as any).agents.get(agentId);
        if (agent) {
          agent.status = status;
          agent.lastActive = new Date();
          (this.agentMeshCore as any).agents.set(agentId, agent);
        }
        logger.debug(`Agent ${agentId} status updated to ${status}`);
      } catch (error) {
        logger.error(`Failed to update agent ${agentId} status:`, error);
      }
    });
  }

  async registerAgent(framework: string, agentData: any): Promise<Agent> {
    if (!this.isInitialized) {
      throw new Error('Agent Integration Layer not initialized');
    }

    const integration = this.integrations.get(framework);
    if (!integration) {
      throw new Error(`Unsupported framework: ${framework}`);
    }

    try {
      // Register agent with the specific integration
      const agent = await integration.registerAgent(agentData);
      
      // Register agent with the mesh core
      const meshAgent = await this.agentMeshCore.registerAgent({
        id: agent.id,
        name: agent.name,
        framework: framework as any,
        capabilities: agent.capabilities,
        privacyLevel: agent.privacyLevel,
        metadata: {
          ...agent.metadata,
          integrationData: agentData
        }
      });

      logger.info(`Agent registered via ${framework} integration: ${agent.id}`);
      this.emit('agent:registered', meshAgent);

      return meshAgent;
    } catch (error) {
      logger.error(`Failed to register agent via ${framework}:`, error);
      throw error;
    }
  }

  async sendInsight(agentId: string, insight: InsightData): Promise<void> {
    if (!this.isInitialized) {
      throw new Error('Agent Integration Layer not initialized');
    }

    try {
      // Get agent to determine framework
      const agent = (this.agentMeshCore as any).agents.get(agentId);
      if (!agent) {
        throw new Error(`Agent not found: ${agentId}`);
      }

      const integration = this.integrations.get(agent.framework);
      if (!integration) {
        throw new Error(`No integration found for framework: ${agent.framework}`);
      }

      // Send insight through the appropriate integration
      await integration.handleInsight(agentId, insight);
      
      // Also emit event for internal processing
      this.emit('agent:insight', agentId, insight);

      logger.debug(`Insight sent to agent ${agentId} via ${agent.framework}`);
    } catch (error) {
      logger.error(`Failed to send insight to agent ${agentId}:`, error);
      throw error;
    }
  }

  async sendMessage(agentId: string, message: any): Promise<any> {
    if (!this.isInitialized) {
      throw new Error('Agent Integration Layer not initialized');
    }

    try {
      // Get agent to determine framework
      const agent = (this.agentMeshCore as any).agents.get(agentId);
      if (!agent) {
        throw new Error(`Agent not found: ${agentId}`);
      }

      const integration = this.integrations.get(agent.framework);
      if (!integration) {
        throw new Error(`No integration found for framework: ${agent.framework}`);
      }

      const response = await integration.sendMessage(agentId, message);
      
      logger.debug(`Message sent to agent ${agentId} via ${agent.framework}`);
      return response;
    } catch (error) {
      logger.error(`Failed to send message to agent ${agentId}:`, error);
      throw error;
    }
  }

  async getAgentStatus(agentId: string): Promise<string> {
    try {
      // Get agent to determine framework
      const agent = (this.agentMeshCore as any).agents.get(agentId);
      if (!agent) {
        throw new Error(`Agent not found: ${agentId}`);
      }

      const integration = this.integrations.get(agent.framework);
      if (!integration) {
        return agent.status; // Return cached status if no integration
      }

      const status = await integration.getAgentStatus(agentId);
      
      // Update cached status
      agent.status = status as any;
      agent.lastActive = new Date();
      (this.agentMeshCore as any).agents.set(agentId, agent);

      return status;
    } catch (error) {
      logger.error(`Failed to get agent ${agentId} status:`, error);
      throw error;
    }
  }

  async broadcastToFramework(framework: string, message: any): Promise<void> {
    const integration = this.integrations.get(framework);
    if (!integration) {
      throw new Error(`Unsupported framework: ${framework}`);
    }

    // Get all agents for this framework with proper type casting
    const allAgents = Array.from((this.agentMeshCore as any).agents.values()) as Agent[];
    const frameworkAgents = allAgents.filter(agent => agent.framework === framework);

    const promises = frameworkAgents.map(async (agent: Agent) => {
      try {
        await integration.sendMessage(agent.id, message);
      } catch (error) {
        logger.error(`Failed to broadcast to agent ${agent.id}:`, error);
      }
    });

    await Promise.allSettled(promises);
    logger.info(`Broadcast sent to ${frameworkAgents.length} ${framework} agents`);
  }

  async getFrameworkStats(): Promise<Record<string, any>> {
    const stats: Record<string, any> = {};
    const allAgents = Array.from((this.agentMeshCore as any).agents.values()) as Agent[];

    for (const framework of this.integrations.keys()) {
      const frameworkAgents = allAgents.filter(agent => agent.framework === framework);
      
      stats[framework] = {
        totalAgents: frameworkAgents.length,
        activeAgents: frameworkAgents.filter(agent => agent.status === 'active').length,
        totalContributions: frameworkAgents.reduce((sum, agent) => sum + agent.knowledgeContributions, 0),
        averageTrustScore: frameworkAgents.length > 0 
          ? frameworkAgents.reduce((sum, agent) => sum + agent.trustScore, 0) / frameworkAgents.length 
          : 0,
        lastActivity: frameworkAgents.length > 0 
          ? Math.max(...frameworkAgents.map(agent => agent.lastActive.getTime()))
          : 0
      };
    }

    return stats;
  }

  getSupportedFrameworks(): string[] {
    return Array.from(this.integrations.keys());
  }

  getIntegration(framework: string): AgentIntegration | undefined {
    return this.integrations.get(framework);
  }

  private getFrameworkSettings(framework: string): Record<string, any> {
    // Return framework-specific settings from environment or config
    const settings: Record<string, any> = {};

    switch (framework) {
      case 'lyzr':
        settings.apiKey = process.env.LYZR_API_KEY;
        settings.endpoint = process.env.LYZR_ENDPOINT || 'https://api.lyzr.ai';
        break;
      case 'langchain':
        settings.apiKey = process.env.LANGCHAIN_API_KEY;
        settings.endpoint = process.env.LANGCHAIN_ENDPOINT;
        break;
      case 'crewai':
        settings.apiKey = process.env.CREWAI_API_KEY;
        settings.endpoint = process.env.CREWAI_ENDPOINT;
        break;
      case 'openai':
        settings.apiKey = process.env.OPENAI_API_KEY;
        settings.endpoint = process.env.OPENAI_ENDPOINT || 'https://api.openai.com/v1';
        break;
    }

    return settings;
  }

  async shutdown(): Promise<void> {
    logger.info('Shutting down Agent Integration Layer...');

    // Shutdown all integrations
    const shutdownPromises = Array.from(this.integrations.values()).map(async (integration) => {
      try {
        await integration.shutdown();
      } catch (error) {
        logger.error('Error shutting down integration:', error);
      }
    });

    await Promise.allSettled(shutdownPromises);

    this.removeAllListeners();
    this.isInitialized = false;
    
    logger.info('Agent Integration Layer shutdown complete');
  }

  // Event emitter methods for integrations to use
  emitInsight(agentId: string, insight: InsightData): void {
    this.emit('agent:insight', agentId, insight);
  }

  emitStatusChange(agentId: string, status: string): void {
    this.emit('agent:status_change', agentId, status);
  }

  emitError(agentId: string, error: Error): void {
    this.emit('agent:error', agentId, error);
  }

  // MCP (Model Context Protocol) support
  async setupMCPConnection(agentId: string, mcpConfig: any): Promise<void> {
    try {
      // Implementation for MCP protocol support
      logger.info(`Setting up MCP connection for agent ${agentId}`);
      
      // This would implement the actual MCP protocol handling
      // For now, we'll just log the setup
      
      this.emit('mcp:connected', agentId, mcpConfig);
    } catch (error) {
      logger.error(`Failed to setup MCP connection for agent ${agentId}:`, error);
      throw error;
    }
  }

  async handleMCPMessage(agentId: string, message: any): Promise<any> {
    try {
      // Handle incoming MCP messages
      logger.debug(`Handling MCP message from agent ${agentId}`);
      
      // Process the message based on MCP protocol
      if (message.type === 'insight') {
        await this.sendInsight(agentId, message.data);
      } else if (message.type === 'query') {
        // Handle query requests
        const result = await this.agentMeshCore.queryKnowledge(message.query);
        return result;
      }
      
      return { success: true };
    } catch (error) {
      logger.error(`Failed to handle MCP message from agent ${agentId}:`, error);
      throw error;
    }
  }
}
import { Router, Request, Response } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import { agentRateLimiter } from '../middleware/rateLimiter';
import { AgentMeshCore } from '../core/AgentMeshCore';
import { 
  AgentRegistrationRequest, 
  ApiResponse, 
  PaginatedResponse,
  Agent 
} from '../types/AgentMesh';
import { logger } from '../utils/logger';
import Joi from 'joi';
import { BadRequestError, NotFoundError } from '../middleware/errorHandler';

const router = Router();

// Validation schemas
const agentRegistrationSchema = Joi.object({
  name: Joi.string().min(1).max(100).optional(),
  framework: Joi.string().valid('lyzr', 'langchain', 'crewai', 'openai', 'unknown').required(),
  capabilities: Joi.array().items(
    Joi.object({
      name: Joi.string().required(),
      description: Joi.string().optional(),
      category: Joi.string().required(),
      confidence: Joi.number().min(0).max(1).required()
    })
  ).optional(),
  privacyLevel: Joi.string().valid('open', 'restricted', 'private').optional(),
  metadata: Joi.object().optional()
});

const agentUpdateSchema = Joi.object({
  name: Joi.string().min(1).max(100).optional(),
  capabilities: Joi.array().items(
    Joi.object({
      name: Joi.string().required(),
      description: Joi.string().optional(),
      category: Joi.string().required(),
      confidence: Joi.number().min(0).max(1).required()
    })
  ).optional(),
  privacyLevel: Joi.string().valid('open', 'restricted', 'private').optional(),
  status: Joi.string().valid('active', 'inactive', 'suspended').optional(),
  metadata: Joi.object().optional()
});

// Apply rate limiting to all agent routes
router.use(agentRateLimiter);

/**
 * @route POST /api/agents/register
 * @desc Register a new agent in the mesh
 * @access Public
 */
router.post('/register', asyncHandler(async (req: Request, res: Response) => {
  const { error, value } = agentRegistrationSchema.validate(req.body);
  
  if (error) {
    throw BadRequestError('Invalid agent registration data', error.details);
  }

  const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
  const agent = await agentMeshCore.registerAgent(value as any);

  logger.info(`Agent registered: ${agent.id} (${agent.framework})`);

  const response: ApiResponse<Agent> = {
    success: true,
    data: agent,
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.status(201).json(response);
}));

/**
 * @route GET /api/agents
 * @desc Get all agents with pagination and filtering
 * @access Public
 */
router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
  const framework = req.query.framework as string;
  const status = req.query.status as string;
  const privacyLevel = req.query.privacyLevel as string;

  const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
  
  // Get all agents (in a real implementation, this would be paginated at the database level)
  const allAgents = Array.from((agentMeshCore as any).agents.values()) as Agent[];
  
  // Apply filters
  let filteredAgents = allAgents;
  
  if (framework) {
    filteredAgents = filteredAgents.filter(agent => agent.framework === framework);
  }
  
  if (status) {
    filteredAgents = filteredAgents.filter(agent => agent.status === status);
  }
  
  if (privacyLevel) {
    filteredAgents = filteredAgents.filter(agent => agent.privacyLevel === privacyLevel);
  }

  // Apply pagination
  const offset = (page - 1) * limit;
  const paginatedAgents = filteredAgents.slice(offset, offset + limit);
  const total = filteredAgents.length;
  const totalPages = Math.ceil(total / limit);

  const response: PaginatedResponse<Agent> = {
    success: true,
    data: paginatedAgents,
    pagination: {
      page,
      limit,
      total,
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

  res.json(response);
}));

/**
 * @route GET /api/agents/:agentId
 * @desc Get a specific agent by ID
 * @access Public
 */
router.get('/:agentId', asyncHandler(async (req: Request, res: Response) => {
  const { agentId } = req.params;
  
  const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
  const agent = (agentMeshCore as any).agents.get(agentId) as Agent;

  if (!agent) {
    throw NotFoundError(`Agent not found: ${agentId}`);
  }

  const response: ApiResponse<Agent> = {
    success: true,
    data: agent,
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.json(response);
}));

/**
 * @route PUT /api/agents/:agentId
 * @desc Update an agent
 * @access Public
 */
router.put('/:agentId', asyncHandler(async (req: Request, res: Response) => {
  const { agentId } = req.params;
  const { error, value } = agentUpdateSchema.validate(req.body);
  
  if (error) {
    throw BadRequestError('Invalid agent update data', error.details);
  }

  const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
  const existingAgent = (agentMeshCore as any).agents.get(agentId) as Agent;

  if (!existingAgent) {
    throw NotFoundError(`Agent not found: ${agentId}`);
  }

  // Update agent properties
  const updatedAgent: Agent = {
    ...existingAgent,
    ...value,
    lastActive: new Date()
  };

  (agentMeshCore as any).agents.set(agentId, updatedAgent);
  
  // Update in database
  const DatabaseManager = require('../services/DatabaseManager').DatabaseManager;
  await DatabaseManager.updateAgent(updatedAgent);

  logger.info(`Agent updated: ${agentId}`);

  const response: ApiResponse<Agent> = {
    success: true,
    data: updatedAgent,
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.json(response);
}));

/**
 * @route DELETE /api/agents/:agentId
 * @desc Deactivate an agent (soft delete)
 * @access Public
 */
router.delete('/:agentId', asyncHandler(async (req: Request, res: Response) => {
  const { agentId } = req.params;
  
  const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
  const agent = (agentMeshCore as any).agents.get(agentId) as Agent;

  if (!agent) {
    throw NotFoundError(`Agent not found: ${agentId}`);
  }

  // Soft delete by setting status to inactive
  const updatedAgent: Agent = {
    ...agent,
    status: 'inactive',
    lastActive: new Date()
  };

  (agentMeshCore as any).agents.set(agentId, updatedAgent);
  
  // Update in database
  const DatabaseManager = require('../services/DatabaseManager').DatabaseManager;
  await DatabaseManager.updateAgent(updatedAgent);

  logger.info(`Agent deactivated: ${agentId}`);

  const response: ApiResponse<{ message: string }> = {
    success: true,
    data: { message: 'Agent deactivated successfully' },
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.json(response);
}));

/**
 * @route GET /api/agents/:agentId/insights
 * @desc Get insights and analytics for a specific agent
 * @access Public
 */
router.get('/:agentId/insights', asyncHandler(async (req: Request, res: Response) => {
  const { agentId } = req.params;
  
  const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
  const insights = await agentMeshCore.getAgentInsights(agentId);

  const response: ApiResponse<typeof insights> = {
    success: true,
    data: insights,
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.json(response);
}));

/**
 * @route GET /api/agents/:agentId/knowledge
 * @desc Get knowledge nodes contributed by a specific agent
 * @access Public
 */
router.get('/:agentId/knowledge', asyncHandler(async (req: Request, res: Response) => {
  const { agentId } = req.params;
  const page = parseInt(req.query.page as string) || 1;
  const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
  
  const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
  
  // Query knowledge for this agent
  const queryResult = await agentMeshCore.queryKnowledge({
    agentId,
    limit,
    offset: (page - 1) * limit
  });

  const totalPages = Math.ceil(queryResult.total / limit);

  const response: PaginatedResponse = {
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

  res.json(response);
}));

/**
 * @route GET /api/agents/stats/overview
 * @desc Get overview statistics for all agents
 * @access Public
 */
router.get('/stats/overview', asyncHandler(async (req: Request, res: Response) => {
  const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
  const metrics = await agentMeshCore.getMeshMetrics();

  const response: ApiResponse<typeof metrics> = {
    success: true,
    data: metrics,
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.json(response);
}));

export default router;
import { Router, Request, Response } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import { rateLimiter } from '../middleware/rateLimiter';
import { AgentMeshCore } from '../core/AgentMeshCore';
import { ApiResponse, GovernanceRule } from '../types/AgentMesh';
import { logger } from '../utils/logger';
import Joi from 'joi';
import { BadRequestError, NotFoundError } from '../middleware/errorHandler';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

// In-memory storage for governance rules (in production, this would be in database)
const governanceRules = new Map<string, GovernanceRule>();

// Validation schemas
const governanceRuleSchema = Joi.object({
  name: Joi.string().min(1).max(100).required(),
  description: Joi.string().max(500).required(),
  type: Joi.string().valid('privacy', 'access', 'sharing', 'retention').required(),
  conditions: Joi.object().required(),
  actions: Joi.object().required(),
  priority: Joi.number().min(1).max(100).default(50),
  isActive: Joi.boolean().default(true)
});

const ruleUpdateSchema = Joi.object({
  name: Joi.string().min(1).max(100).optional(),
  description: Joi.string().max(500).optional(),
  conditions: Joi.object().optional(),
  actions: Joi.object().optional(),
  priority: Joi.number().min(1).max(100).optional(),
  isActive: Joi.boolean().optional()
});

// Apply rate limiting to all governance routes
router.use(rateLimiter);

/**
 * @route POST /api/governance/rules
 * @desc Create a new governance rule
 * @access Public
 */
router.post('/rules', asyncHandler(async (req: Request, res: Response) => {
  const { error, value } = governanceRuleSchema.validate(req.body);
  
  if (error) {
    throw BadRequestError('Invalid governance rule data', error.details);
  }

  const rule: GovernanceRule = {
    id: uuidv4(),
    ...value,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  governanceRules.set(rule.id, rule);

  logger.info(`Governance rule created: ${rule.id} (${rule.type})`);

  const response: ApiResponse<GovernanceRule> = {
    success: true,
    data: rule,
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.status(201).json(response);
}));

/**
 * @route GET /api/governance/rules
 * @desc Get all governance rules with filtering
 * @access Public
 */
router.get('/rules', asyncHandler(async (req: Request, res: Response) => {
  const type = req.query.type as string;
  const isActive = req.query.isActive === 'true' ? true : req.query.isActive === 'false' ? false : undefined;
  const priority = req.query.priority ? parseInt(req.query.priority as string) : undefined;

  let rules = Array.from(governanceRules.values());

  // Apply filters
  if (type) {
    rules = rules.filter(rule => rule.type === type);
  }

  if (isActive !== undefined) {
    rules = rules.filter(rule => rule.isActive === isActive);
  }

  if (priority) {
    rules = rules.filter(rule => rule.priority >= priority);
  }

  // Sort by priority (higher first) and then by creation date
  rules.sort((a, b) => {
    if (a.priority !== b.priority) {
      return b.priority - a.priority;
    }
    return b.createdAt.getTime() - a.createdAt.getTime();
  });

  const response: ApiResponse<GovernanceRule[]> = {
    success: true,
    data: rules,
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.json(response);
}));

/**
 * @route GET /api/governance/rules/:ruleId
 * @desc Get a specific governance rule
 * @access Public
 */
router.get('/rules/:ruleId', asyncHandler(async (req: Request, res: Response) => {
  const { ruleId } = req.params;
  const rule = governanceRules.get(ruleId);

  if (!rule) {
    throw NotFoundError(`Governance rule not found: ${ruleId}`);
  }

  const response: ApiResponse<GovernanceRule> = {
    success: true,
    data: rule,
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.json(response);
}));

/**
 * @route PUT /api/governance/rules/:ruleId
 * @desc Update a governance rule
 * @access Public
 */
router.put('/rules/:ruleId', asyncHandler(async (req: Request, res: Response) => {
  const { ruleId } = req.params;
  const { error, value } = ruleUpdateSchema.validate(req.body);
  
  if (error) {
    throw BadRequestError('Invalid rule update data', error.details);
  }

  const existingRule = governanceRules.get(ruleId);
  if (!existingRule) {
    throw NotFoundError(`Governance rule not found: ${ruleId}`);
  }

  const updatedRule: GovernanceRule = {
    ...existingRule,
    ...value,
    updatedAt: new Date()
  };

  governanceRules.set(ruleId, updatedRule);

  logger.info(`Governance rule updated: ${ruleId}`);

  const response: ApiResponse<GovernanceRule> = {
    success: true,
    data: updatedRule,
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.json(response);
}));

/**
 * @route DELETE /api/governance/rules/:ruleId
 * @desc Delete a governance rule
 * @access Public
 */
router.delete('/rules/:ruleId', asyncHandler(async (req: Request, res: Response) => {
  const { ruleId } = req.params;
  const rule = governanceRules.get(ruleId);

  if (!rule) {
    throw NotFoundError(`Governance rule not found: ${ruleId}`);
  }

  governanceRules.delete(ruleId);

  logger.info(`Governance rule deleted: ${ruleId}`);

  const response: ApiResponse<{ message: string }> = {
    success: true,
    data: { message: 'Governance rule deleted successfully' },
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.json(response);
}));

/**
 * @route POST /api/governance/rules/:ruleId/evaluate
 * @desc Evaluate a governance rule against specific data
 * @access Public
 */
router.post('/rules/:ruleId/evaluate', asyncHandler(async (req: Request, res: Response) => {
  const { ruleId } = req.params;
  const rule = governanceRules.get(ruleId);

  if (!rule) {
    throw NotFoundError(`Governance rule not found: ${ruleId}`);
  }

  const evaluationSchema = Joi.object({
    data: Joi.any().required(),
    context: Joi.object().optional()
  });

  const { error, value } = evaluationSchema.validate(req.body);
  
  if (error) {
    throw BadRequestError('Invalid evaluation data', error.details);
  }

  const { data, context } = value;

  // Evaluate the rule against the provided data
  const evaluationResult = evaluateGovernanceRule(rule, data, context);

  const response: ApiResponse<{
    rule: GovernanceRule;
    evaluation: {
      passed: boolean;
      reason: string;
      actions: any[];
      timestamp: Date;
    };
  }> = {
    success: true,
    data: {
      rule,
      evaluation: evaluationResult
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
 * @route POST /api/governance/evaluate-knowledge
 * @desc Evaluate knowledge sharing permissions
 * @access Public
 */
router.post('/evaluate-knowledge', asyncHandler(async (req: Request, res: Response) => {
  const evaluationSchema = Joi.object({
    agentId: Joi.string().required(),
    knowledgeType: Joi.string().required(),
    data: Joi.any().required(),
    targetAgents: Joi.array().items(Joi.string()).optional(),
    context: Joi.object().optional()
  });

  const { error, value } = evaluationSchema.validate(req.body);
  
  if (error) {
    throw BadRequestError('Invalid knowledge evaluation data', error.details);
  }

  const { agentId, knowledgeType, data, targetAgents, context } = value;

  // Get all active privacy and sharing rules
  const relevantRules = Array.from(governanceRules.values())
    .filter(rule => rule.isActive && (rule.type === 'privacy' || rule.type === 'sharing'))
    .sort((a, b) => b.priority - a.priority);

  const evaluationResults = [];
  let overallPermission = true;
  let restrictionReasons: string[] = [];

  for (const rule of relevantRules) {
    const evaluation = evaluateGovernanceRule(rule, {
      agentId,
      knowledgeType,
      data,
      targetAgents
    }, context);

    evaluationResults.push({
      ruleId: rule.id,
      ruleName: rule.name,
      passed: evaluation.passed,
      reason: evaluation.reason,
      actions: evaluation.actions
    });

    if (!evaluation.passed) {
      overallPermission = false;
      restrictionReasons.push(`${rule.name}: ${evaluation.reason}`);
    }
  }

  const response: ApiResponse<{
    permitted: boolean;
    restrictions: string[];
    evaluations: any[];
    recommendation: string;
  }> = {
    success: true,
    data: {
      permitted: overallPermission,
      restrictions: restrictionReasons,
      evaluations: evaluationResults,
      recommendation: overallPermission 
        ? 'Knowledge sharing is permitted'
        : 'Knowledge sharing is restricted due to governance rules'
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
 * @route GET /api/governance/compliance-report
 * @desc Generate compliance report
 * @access Public
 */
router.get('/compliance-report', asyncHandler(async (req: Request, res: Response) => {
  const agentMeshCore: AgentMeshCore = req.app.locals.agentMeshCore;
  const allAgents = Array.from((agentMeshCore as any).agents.values()) as any[];
  const allKnowledge = Array.from((agentMeshCore as any).knowledgeGraph.values()) as any[];
  const allRules = Array.from(governanceRules.values());

  // Analyze compliance
  const complianceReport = {
    summary: {
      totalAgents: allAgents.length,
      totalKnowledgeNodes: allKnowledge.length,
      totalGovernanceRules: allRules.length,
      activeRules: allRules.filter(rule => rule.isActive).length,
      reportGeneratedAt: new Date()
    },
    ruleCompliance: [] as any[],
    privacyAnalysis: {
      openAgents: allAgents.filter((agent: any) => agent.privacyLevel === 'open').length,
      restrictedAgents: allAgents.filter((agent: any) => agent.privacyLevel === 'restricted').length,
      privateAgents: allAgents.filter((agent: any) => agent.privacyLevel === 'private').length
    },
    dataRetention: {
      // Analyze data age and retention policies
      oldData: allKnowledge.filter((node: any) => {
        const ageInDays = (Date.now() - node.timestamp.getTime()) / (1000 * 60 * 60 * 24);
        return ageInDays > 365; // Data older than 1 year
      }).length,
      recentData: allKnowledge.filter((node: any) => {
        const ageInDays = (Date.now() - node.timestamp.getTime()) / (1000 * 60 * 60 * 24);
        return ageInDays <= 30; // Data from last 30 days
      }).length
    },
    recommendations: [] as string[]
  };

  // Evaluate each rule against current data
  for (const rule of allRules.filter(rule => rule.isActive)) {
    let compliantItems = 0;
    let totalItems = 0;

    if (rule.type === 'privacy' || rule.type === 'sharing') {
      totalItems = allKnowledge.length;
      for (const knowledge of allKnowledge) {
        const evaluation = evaluateGovernanceRule(rule, knowledge);
        if (evaluation.passed) {
          compliantItems++;
        }
      }
    } else if (rule.type === 'access') {
      totalItems = allAgents.length;
      for (const agent of allAgents) {
        const evaluation = evaluateGovernanceRule(rule, agent);
        if (evaluation.passed) {
          compliantItems++;
        }
      }
    }

    complianceReport.ruleCompliance.push({
      ruleId: rule.id,
      ruleName: rule.name,
      ruleType: rule.type,
      compliantItems,
      totalItems,
      complianceRate: totalItems > 0 ? (compliantItems / totalItems) * 100 : 100,
      priority: rule.priority
    });
  }

  // Generate recommendations
  const lowComplianceRules = complianceReport.ruleCompliance.filter(rc => rc.complianceRate < 80);
  if (lowComplianceRules.length > 0) {
    complianceReport.recommendations.push(
      `${lowComplianceRules.length} governance rules have compliance rates below 80%. Review and update these rules.`
    );
  }

  if (complianceReport.privacyAnalysis.openAgents > complianceReport.privacyAnalysis.privateAgents) {
    complianceReport.recommendations.push(
      'Consider implementing stricter privacy controls as most agents are configured with open privacy levels.'
    );
  }

  if (complianceReport.dataRetention.oldData > 0) {
    complianceReport.recommendations.push(
      `${complianceReport.dataRetention.oldData} knowledge nodes are older than 1 year. Consider implementing data retention policies.`
    );
  }

  const response: ApiResponse<typeof complianceReport> = {
    success: true,
    data: complianceReport,
    metadata: {
      timestamp: new Date(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
      version: '1.0.0'
    }
  };

  res.json(response);
}));

// Helper function to evaluate governance rules
function evaluateGovernanceRule(rule: GovernanceRule, data: any, context?: any): {
  passed: boolean;
  reason: string;
  actions: any[];
  timestamp: Date;
} {
  const result = {
    passed: true,
    reason: 'Rule evaluation passed',
    actions: [] as any[],
    timestamp: new Date()
  };

  try {
    // Simple rule evaluation logic (in production, this would be more sophisticated)
    const conditions = rule.conditions;
    
    // Example condition evaluations
    if (conditions.privacyLevel && data.privacyLevel) {
      if (conditions.privacyLevel === 'private' && data.privacyLevel !== 'private') {
        result.passed = false;
        result.reason = 'Data does not meet required privacy level';
      }
    }

    if (conditions.confidenceMin && data.confidence !== undefined) {
      if (data.confidence < conditions.confidenceMin) {
        result.passed = false;
        result.reason = `Data confidence (${data.confidence}) below minimum required (${conditions.confidenceMin})`;
      }
    }

    if (conditions.allowedAgents && data.agentId) {
      if (!conditions.allowedAgents.includes(data.agentId)) {
        result.passed = false;
        result.reason = `Agent ${data.agentId} not in allowed agents list`;
      }
    }

    if (conditions.blockedTypes && data.type) {
      if (conditions.blockedTypes.includes(data.type)) {
        result.passed = false;
        result.reason = `Knowledge type ${data.type} is blocked by governance rule`;
      }
    }

    // Apply actions if rule passes or fails
    if (rule.actions) {
      if (result.passed && rule.actions.onPass) {
        result.actions.push(...rule.actions.onPass);
      } else if (!result.passed && rule.actions.onFail) {
        result.actions.push(...rule.actions.onFail);
      }
    }

  } catch (error) {
    result.passed = false;
    result.reason = `Rule evaluation error: ${error instanceof Error ? error.message : 'Unknown error'}`;
  }

  return result;
}

export default router;
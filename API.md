# AgentMesh API Documentation

## Overview

The AgentMesh API provides a comprehensive REST interface for managing multi-agent knowledge graphs, enabling seamless integration with various AI frameworks including Lyzr, LangChain, CrewAI, and OpenAI SDK.

## Base URL

```
http://localhost:5000/api
```

## Authentication

Currently, the API uses basic authentication. In production, implement JWT tokens:

```javascript
// Request headers
{
  "Authorization": "Bearer <jwt-token>",
  "Content-Type": "application/json"
}
```

## API Endpoints

### 1. Agent Management

#### Register Agent

Register a new agent in the AgentMesh system.

**Endpoint:** `POST /agents/register`

**Request Body:**
```json
{
  "name": "MyAgent",
  "type": "lyzr",
  "capabilities": ["text-generation", "analysis"],
  "metadata": {
    "version": "1.0.0",
    "description": "AI agent for text processing"
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "agent_123",
    "name": "MyAgent",
    "type": "lyzr",
    "capabilities": ["text-generation", "analysis"],
    "status": "active",
    "createdAt": "2025-01-16T03:00:00.000Z"
  }
}
```

**Status Codes:**
- `201`: Agent registered successfully
- `400`: Invalid request data
- `409`: Agent already exists

#### Get All Agents

Retrieve all registered agents.

**Endpoint:** `GET /agents`

**Query Parameters:**
- `type` (optional): Filter by agent type
- `status` (optional): Filter by status (active, inactive)
- `limit` (optional): Number of results (default: 50)
- `offset` (optional): Pagination offset (default: 0)

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "agent_123",
      "name": "MyAgent",
      "type": "lyzr",
      "capabilities": ["text-generation", "analysis"],
      "status": "active",
      "createdAt": "2025-01-16T03:00:00.000Z"
    }
  ],
  "pagination": {
    "total": 1,
    "limit": 50,
    "offset": 0
  }
}
```

#### Get Agent by ID

Retrieve a specific agent by ID.

**Endpoint:** `GET /agents/:id`

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "agent_123",
    "name": "MyAgent",
    "type": "lyzr",
    "capabilities": ["text-generation", "analysis"],
    "status": "active",
    "metadata": {
      "version": "1.0.0",
      "description": "AI agent for text processing"
    },
    "createdAt": "2025-01-16T03:00:00.000Z",
    "lastActive": "2025-01-16T03:30:00.000Z"
  }
}
```

#### Update Agent

Update agent information.

**Endpoint:** `PUT /agents/:id`

**Request Body:**
```json
{
  "name": "UpdatedAgent",
  "capabilities": ["text-generation", "analysis", "summarization"],
  "metadata": {
    "version": "1.1.0",
    "description": "Updated AI agent for text processing"
  }
}
```

#### Delete Agent

Remove an agent from the system.

**Endpoint:** `DELETE /agents/:id`

**Response:**
```json
{
  "success": true,
  "message": "Agent deleted successfully"
}
```

### 2. Knowledge Management

#### Add Knowledge

Add new knowledge to the graph.

**Endpoint:** `POST /knowledge`

**Request Body:**
```json
{
  "agentId": "agent_123",
  "content": "Machine learning is a subset of artificial intelligence",
  "type": "fact",
  "tags": ["ml", "ai", "definition"],
  "metadata": {
    "source": "training_data",
    "confidence": 0.95,
    "timestamp": "2025-01-16T03:00:00.000Z"
  },
  "privacyLevel": "open"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "knowledge_456",
    "agentId": "agent_123",
    "content": "Machine learning is a subset of artificial intelligence",
    "type": "fact",
    "tags": ["ml", "ai", "definition"],
    "privacyLevel": "open",
    "createdAt": "2025-01-16T03:00:00.000Z"
  }
}
```

#### Get Knowledge

Retrieve knowledge entries.

**Endpoint:** `GET /knowledge`

**Query Parameters:**
- `agentId` (optional): Filter by agent
- `type` (optional): Filter by knowledge type
- `tags` (optional): Filter by tags (comma-separated)
- `privacyLevel` (optional): Filter by privacy level
- `search` (optional): Full-text search
- `limit` (optional): Number of results (default: 50)
- `offset` (optional): Pagination offset (default: 0)

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "knowledge_456",
      "agentId": "agent_123",
      "content": "Machine learning is a subset of artificial intelligence",
      "type": "fact",
      "tags": ["ml", "ai", "definition"],
      "privacyLevel": "open",
      "createdAt": "2025-01-16T03:00:00.000Z"
    }
  ],
  "pagination": {
    "total": 1,
    "limit": 50,
    "offset": 0
  }
}
```

#### Update Knowledge

Update existing knowledge.

**Endpoint:** `PUT /knowledge/:id`

**Request Body:**
```json
{
  "content": "Updated content",
  "tags": ["updated", "ml", "ai"],
  "metadata": {
    "lastModified": "2025-01-16T04:00:00.000Z"
  }
}
```

#### Delete Knowledge

Remove knowledge from the graph.

**Endpoint:** `DELETE /knowledge/:id`

### 3. Relationships

#### Create Relationship

Create a relationship between knowledge nodes.

**Endpoint:** `POST /knowledge/relationships`

**Request Body:**
```json
{
  "sourceId": "knowledge_456",
  "targetId": "knowledge_789",
  "type": "relates_to",
  "weight": 0.8,
  "metadata": {
    "description": "Conceptual relationship",
    "createdBy": "agent_123"
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "rel_101",
    "sourceId": "knowledge_456",
    "targetId": "knowledge_789",
    "type": "relates_to",
    "weight": 0.8,
    "createdAt": "2025-01-16T03:00:00.000Z"
  }
}
```

#### Get Relationships

Retrieve relationships for a knowledge node.

**Endpoint:** `GET /knowledge/:id/relationships`

**Query Parameters:**
- `direction` (optional): "incoming", "outgoing", or "both" (default: "both")
- `type` (optional): Filter by relationship type
- `minWeight` (optional): Minimum relationship weight

### 4. Query Interface

#### Search Knowledge

Perform advanced search across the knowledge graph.

**Endpoint:** `POST /query/search`

**Request Body:**
```json
{
  "query": "machine learning algorithms",
  "filters": {
    "agentIds": ["agent_123"],
    "types": ["fact", "insight"],
    "tags": ["ml"],
    "privacyLevel": "open",
    "dateRange": {
      "start": "2025-01-01T00:00:00.000Z",
      "end": "2025-01-16T23:59:59.000Z"
    }
  },
  "options": {
    "includeRelationships": true,
    "maxResults": 20,
    "sortBy": "relevance"
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "results": [
      {
        "knowledge": {
          "id": "knowledge_456",
          "content": "Machine learning is a subset of artificial intelligence",
          "type": "fact",
          "relevanceScore": 0.95
        },
        "relationships": [
          {
            "id": "rel_101",
            "targetId": "knowledge_789",
            "type": "relates_to",
            "weight": 0.8
          }
        ]
      }
    ],
    "totalResults": 1,
    "queryTime": "45ms"
  }
}
```

#### Graph Query

Execute Cypher queries on the knowledge graph.

**Endpoint:** `POST /query/graph`

**Request Body:**
```json
{
  "cypher": "MATCH (a:Agent)-[:CREATED]->(k:Knowledge) WHERE a.type = $agentType RETURN a, k LIMIT 10",
  "parameters": {
    "agentType": "lyzr"
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "records": [
      {
        "a": {
          "id": "agent_123",
          "name": "MyAgent",
          "type": "lyzr"
        },
        "k": {
          "id": "knowledge_456",
          "content": "Machine learning is a subset of artificial intelligence"
        }
      }
    ],
    "summary": {
      "queryType": "r",
      "counters": {},
      "plan": {},
      "resultAvailableAfter": 1,
      "resultConsumedAfter": 2
    }
  }
}
```

### 5. Analytics

#### Get Analytics

Retrieve system analytics and metrics.

**Endpoint:** `GET /analytics`

**Query Parameters:**
- `timeRange` (optional): "1h", "24h", "7d", "30d" (default: "24h")
- `metrics` (optional): Comma-separated list of metrics

**Response:**
```json
{
  "success": true,
  "data": {
    "overview": {
      "totalAgents": 5,
      "totalKnowledge": 1250,
      "totalRelationships": 3400,
      "activeAgents": 4
    },
    "agentMetrics": [
      {
        "agentId": "agent_123",
        "name": "MyAgent",
        "knowledgeCount": 250,
        "relationshipCount": 680,
        "lastActive": "2025-01-16T03:30:00.000Z"
      }
    ],
    "knowledgeMetrics": {
      "byType": {
        "fact": 500,
        "insight": 300,
        "prediction": 200,
        "observation": 250
      },
      "byPrivacyLevel": {
        "open": 800,
        "restricted": 300,
        "private": 150
      }
    },
    "performanceMetrics": {
      "avgQueryTime": "25ms",
      "cacheHitRate": 0.85,
      "errorRate": 0.02
    }
  }
}
```

#### Get Agent Analytics

Retrieve analytics for a specific agent.

**Endpoint:** `GET /analytics/agents/:id`

**Response:**
```json
{
  "success": true,
  "data": {
    "agent": {
      "id": "agent_123",
      "name": "MyAgent",
      "type": "lyzr"
    },
    "metrics": {
      "knowledgeCount": 250,
      "relationshipCount": 680,
      "avgKnowledgeQuality": 0.87,
      "collaborationScore": 0.92
    },
    "activity": {
      "lastActive": "2025-01-16T03:30:00.000Z",
      "totalInteractions": 1500,
      "knowledgeCreated": 250,
      "relationshipsFormed": 680
    },
    "timeline": [
      {
        "date": "2025-01-16",
        "knowledgeAdded": 15,
        "relationshipsCreated": 32
      }
    ]
  }
}
```

### 6. Data Governance

#### Get Privacy Settings

Retrieve privacy and governance settings.

**Endpoint:** `GET /governance/privacy`

**Response:**
```json
{
  "success": true,
  "data": {
    "privacyLevels": ["open", "restricted", "private"],
    "defaultPrivacyLevel": "restricted",
    "dataRetentionPeriod": "365d",
    "anonymizationEnabled": true,
    "auditLogging": true
  }
}
```

#### Update Privacy Settings

Update privacy and governance settings.

**Endpoint:** `PUT /governance/privacy`

**Request Body:**
```json
{
  "defaultPrivacyLevel": "restricted",
  "dataRetentionPeriod": "180d",
  "anonymizationEnabled": true
}
```

#### Get Audit Log

Retrieve audit log entries.

**Endpoint:** `GET /governance/audit`

**Query Parameters:**
- `agentId` (optional): Filter by agent
- `action` (optional): Filter by action type
- `startDate` (optional): Start date for log entries
- `endDate` (optional): End date for log entries
- `limit` (optional): Number of results (default: 100)

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "audit_001",
      "timestamp": "2025-01-16T03:00:00.000Z",
      "agentId": "agent_123",
      "action": "knowledge_created",
      "resourceId": "knowledge_456",
      "metadata": {
        "ipAddress": "192.168.1.100",
        "userAgent": "AgentMesh/1.0"
      }
    }
  ],
  "pagination": {
    "total": 1,
    "limit": 100,
    "offset": 0
  }
}
```

### 7. System Health

#### Health Check

Check system health and status.

**Endpoint:** `GET /health`

**Response:**
```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "timestamp": "2025-01-16T03:00:00.000Z",
    "version": "1.0.0",
    "uptime": "2h 30m 15s",
    "services": {
      "database": {
        "status": "connected",
        "responseTime": "5ms"
      },
      "cache": {
        "status": "connected",
        "responseTime": "2ms"
      }
    }
  }
}
```

#### Database Health

Check database connectivity and performance.

**Endpoint:** `GET /health/database`

**Response:**
```json
{
  "success": true,
  "data": {
    "status": "connected",
    "responseTime": "5ms",
    "nodeCount": 1255,
    "relationshipCount": 3400,
    "lastBackup": "2025-01-16T02:00:00.000Z"
  }
}
```

#### Cache Health

Check cache system status.

**Endpoint:** `GET /health/cache`

**Response:**
```json
{
  "success": true,
  "data": {
    "status": "connected",
    "responseTime": "2ms",
    "hitRate": 0.85,
    "memoryUsage": "45%",
    "keyCount": 1250
  }
}
```

## Error Handling

### Error Response Format

All API errors follow a consistent format:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request data",
    "details": {
      "field": "name",
      "reason": "Name is required"
    },
    "timestamp": "2025-01-16T03:00:00.000Z"
  }
}
```

### Error Codes

| Code | Description | HTTP Status |
|------|-------------|-------------|
| `VALIDATION_ERROR` | Invalid request data | 400 |
| `AUTHENTICATION_ERROR` | Invalid or missing authentication | 401 |
| `AUTHORIZATION_ERROR` | Insufficient permissions | 403 |
| `NOT_FOUND` | Resource not found | 404 |
| `CONFLICT` | Resource already exists | 409 |
| `RATE_LIMIT_EXCEEDED` | Too many requests | 429 |
| `INTERNAL_ERROR` | Server error | 500 |
| `SERVICE_UNAVAILABLE` | Service temporarily unavailable | 503 |

## Rate Limiting

The API implements rate limiting to ensure fair usage:

- **Default Limit**: 100 requests per minute per IP
- **Authenticated Limit**: 1000 requests per minute per user
- **Headers**: Rate limit information is included in response headers

```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1642291200
```

## Pagination

List endpoints support pagination using offset-based pagination:

**Query Parameters:**
- `limit`: Number of results per page (default: 50, max: 100)
- `offset`: Number of results to skip (default: 0)

**Response Format:**
```json
{
  "data": [...],
  "pagination": {
    "total": 250,
    "limit": 50,
    "offset": 0,
    "hasNext": true,
    "hasPrev": false
  }
}
```

## WebSocket API

For real-time updates, AgentMesh provides WebSocket endpoints:

### Connection

```javascript
const ws = new WebSocket('ws://localhost:5000/ws');

// Authentication
ws.send(JSON.stringify({
  type: 'auth',
  token: 'your-jwt-token'
}));
```

### Events

#### Knowledge Updates

```javascript
// Subscribe to knowledge updates
ws.send(JSON.stringify({
  type: 'subscribe',
  channel: 'knowledge',
  filters: {
    agentIds: ['agent_123']
  }
}));

// Receive updates
ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  if (data.type === 'knowledge_created') {
    console.log('New knowledge:', data.payload);
  }
};
```

#### Agent Status

```javascript
// Subscribe to agent status updates
ws.send(JSON.stringify({
  type: 'subscribe',
  channel: 'agents'
}));
```

## SDK Examples

### JavaScript/Node.js

```javascript
const AgentMeshClient = require('@agentmesh/client');

const client = new AgentMeshClient({
  baseURL: 'http://localhost:5000/api',
  apiKey: 'your-api-key'
});

// Register agent
const agent = await client.agents.register({
  name: 'MyAgent',
  type: 'lyzr',
  capabilities: ['text-generation']
});

// Add knowledge
const knowledge = await client.knowledge.create({
  agentId: agent.id,
  content: 'Machine learning is powerful',
  type: 'insight'
});

// Search knowledge
const results = await client.query.search({
  query: 'machine learning',
  filters: { agentIds: [agent.id] }
});
```

### Python

```python
from agentmesh import AgentMeshClient

client = AgentMeshClient(
    base_url='http://localhost:5000/api',
    api_key='your-api-key'
)

# Register agent
agent = client.agents.register(
    name='MyAgent',
    type='lyzr',
    capabilities=['text-generation']
)

# Add knowledge
knowledge = client.knowledge.create(
    agent_id=agent['id'],
    content='Machine learning is powerful',
    type='insight'
)

# Search knowledge
results = client.query.search(
    query='machine learning',
    filters={'agent_ids': [agent['id']]}
)
```

## Testing

### Unit Tests

```bash
# Run API tests
npm test

# Run specific test suite
npm test -- --grep "Agent Management"

# Run with coverage
npm run test:coverage
```

### Integration Tests

```bash
# Start test environment
docker-compose -f docker-compose.test.yml up -d

# Run integration tests
npm run test:integration

# Cleanup
docker-compose -f docker-compose.test.yml down
```

### Load Testing

```bash
# Install artillery
npm install -g artillery

# Run load tests
artillery run tests/load/api-load-test.yml
```

## Changelog

### v1.0.0 (2025-01-16)
- Initial API release
- Agent management endpoints
- Knowledge graph operations
- Query interface
- Analytics and governance
- WebSocket support

---

**Last Updated**: 2025-01-16
**API Version**: 1.0.0
**Documentation Version**: 1.0.0
# AgentMesh: Neural Fabric for Multi-Agent Intelligence

[![GitHub Repository](https://img.shields.io/badge/GitHub-lyzr__agentmesh-blue?logo=github)](https://github.com/jayant99acharya/lyzr_agentmesh)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-18+-blue.svg)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5+-blue.svg)](https://www.typescriptlang.org/)

## 🔗 Repository
**GitHub**: https://github.com/jayant99acharya/lyzr_agentmesh

## 🚀 Overview

AgentMesh is a revolutionary system that creates a unified knowledge layer for multi-agent intelligence. It aggregates insights and patterns from different AI agents into a central, queryable knowledge base, enabling organizations to harness collective intelligence across their agentic systems.

### 🎯 Problem Statement

Agentic systems are rapidly spreading across organizations, but these agents often work in isolation, locking valuable insights within their local contexts. AgentMesh solves this by creating a neural fabric that connects agents and enables knowledge sharing while maintaining privacy and governance controls.

### ✨ Key Features

- **🔗 Multi-Framework Support**: Seamless integration with Lyzr, LangChain, CrewAI, and OpenAI SDK
- **🧠 Dynamic Knowledge Graph**: Adaptive structure that evolves with new agents and insights
- **🔒 Privacy Controls**: Granular data sharing and filtering mechanisms
- **📊 Real-time Analytics**: Live insights into agent behavior and patterns
- **⚡ Scalable Architecture**: Handles dynamic agent addition and large-scale data
- **🌐 RESTful APIs**: Easy querying and integration capabilities
- **📱 Interactive Dashboard**: Visual interface for mesh exploration and management

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Lyzr Agent   │    │ LangChain Agent │    │  CrewAI Agent   │
└─────────┬───────┘    └─────────┬───────┘    └─────────┬───────┘
          │                      │                      │
          └──────────────────────┼──────────────────────┘
                                 │
                    ┌─────────────▼─────────────┐
                    │   Agent Integration       │
                    │      Layer (MCP)          │
                    └─────────────┬─────────────┘
                                 │
                    ┌─────────────▼─────────────┐
                    │   Data Governance         │
                    │     & Privacy             │
                    └─────────────┬─────────────┘
                                 │
                    ┌─────────────▼─────────────┐
                    │   Knowledge Graph         │
                    │      Engine               │
                    └─────────────┬─────────────┘
                                 │
                    ┌─────────────▼─────────────┐
                    │   Query & Analytics       │
                    │      Interface            │
                    └─────────────┬─────────────┘
                                 │
                    ┌─────────────▼─────────────┐
                    │   Frontend Dashboard      │
                    └───────────────────────────┘
```

### Core Components

1. **Knowledge Graph Engine**: Central mesh storing agent insights and relationships
2. **Agent Integration Layer**: Supports multiple frameworks with MCP protocol
3. **Data Governance Engine**: Privacy controls and knowledge filtering
4. **Query Interface**: Advanced querying with graph traversal and analytics
5. **Frontend Dashboard**: Interactive visualization and management interface

## 🚀 Quick Start

### Prerequisites

- Node.js 18+
- Python 3.9+
- Docker & Docker Compose
- Neo4j Database
- Redis Cache

### Installation

1. **Clone the repository**
```bash
git clone https://github.com/jayant99acharya/lyzr_agentmesh.git
cd lyzr_agentmesh
```

2. **Start with Docker Compose (Recommended)**
```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f
```

3. **Manual Installation**
```bash
# Install root dependencies
npm install

# Install backend dependencies
cd backend && npm install

# Install frontend dependencies
cd ../frontend && npm install

# Start services manually
npm run dev
```

### Environment Configuration

Create `.env` files in both backend and frontend directories:

**Backend (.env)**
```env
NODE_ENV=development
PORT=5000
NEO4J_URI=bolt://localhost:7687
NEO4J_USERNAME=neo4j
NEO4J_PASSWORD=agentmesh123
REDIS_URL=redis://localhost:6379
FRONTEND_URL=http://localhost:3000
LOG_LEVEL=info

# Framework API Keys (optional)
LYZR_API_KEY=your_lyzr_api_key
LANGCHAIN_API_KEY=your_langchain_api_key
CREWAI_API_KEY=your_crewai_api_key
OPENAI_API_KEY=your_openai_api_key
```

**Frontend (.env)**
```env
REACT_APP_API_URL=http://localhost:5000
REACT_APP_WS_URL=ws://localhost:5000
```

## 📖 Usage

### 1. Agent Registration

Register agents from different frameworks:

```javascript
// Register a Lyzr agent
POST /api/agents/register
{
  "name": "Sales Intelligence Agent",
  "framework": "lyzr",
  "capabilities": [
    {
      "name": "customer_analysis",
      "description": "Analyze customer segments",
      "category": "analytics",
      "confidence": 0.9
    }
  ],
  "privacyLevel": "restricted",
  "metadata": {
    "lyzrAgentId": "lyzr-sales-001",
    "version": "1.0.0"
  }
}
```

### 2. Knowledge Insertion

Contribute insights to the mesh:

```javascript
// Insert knowledge
POST /api/knowledge/insert
{
  "agentId": "agent-uuid",
  "insight": {
    "type": "customer_analysis",
    "data": {
      "segments": ["enterprise", "smb"],
      "growth_rate": 0.15
    },
    "confidence": 0.9,
    "tags": ["customer", "analysis", "growth"]
  }
}
```

### 3. Knowledge Querying

Query the knowledge graph:

```javascript
// Basic query
GET /api/knowledge/query?type=customer_analysis&confidenceMin=0.8

// Advanced graph query
POST /api/query/graph
{
  "startNodes": ["node-id-1"],
  "traversal": {
    "direction": "outgoing",
    "maxDepth": 3,
    "minWeight": 0.7
  },
  "nodeFilters": {
    "types": ["customer_analysis", "market_trends"],
    "confidenceMin": 0.8
  }
}
```

### 4. Governance Rules

Set up data governance:

```javascript
// Create governance rule
POST /api/governance/rules
{
  "name": "Customer Data Privacy",
  "description": "Restrict sharing of sensitive customer data",
  "type": "privacy",
  "conditions": {
    "dataTypes": ["customer_pii"],
    "privacyLevel": "private"
  },
  "actions": {
    "onFail": ["block_sharing", "log_attempt"]
  },
  "priority": 90
}
```

## 🔌 Agent Integration Examples

### Lyzr Agent Integration

```python
# See agents/examples/lyzr_agent_example.py
from agentmesh import LyzrAgentMeshIntegration

agent = LyzrAgentMeshIntegration({
    'name': 'Lyzr Sales Agent',
    'capabilities': ['customer_analysis', 'market_research'],
    'privacy_level': 'restricted'
})

await agent.register_with_mesh()
await agent.contribute_insight('customer_analysis', data, confidence=0.9)
```

### LangChain Agent Integration

```python
from langchain.agents import AgentExecutor
from agentmesh import LangChainMeshAdapter

# Wrap your LangChain agent
mesh_adapter = LangChainMeshAdapter(agent_executor)
await mesh_adapter.connect_to_mesh('http://localhost:5000')
```

### CrewAI Agent Integration

```python
from crewai import Agent, Task, Crew
from agentmesh import CrewAIMeshIntegration

# Connect CrewAI crew to mesh
mesh_integration = CrewAIMeshIntegration(crew)
await mesh_integration.register_crew_with_mesh()
```

## 📊 API Documentation

### Core Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/agents/register` | POST | Register a new agent |
| `/api/agents` | GET | List all agents |
| `/api/agents/:id` | GET | Get agent details |
| `/api/knowledge/insert` | POST | Insert knowledge |
| `/api/knowledge/query` | GET | Query knowledge |
| `/api/query/advanced` | POST | Advanced querying |
| `/api/query/graph` | POST | Graph traversal queries |
| `/api/governance/rules` | POST/GET | Manage governance rules |
| `/api/analytics/dashboard` | GET | Dashboard analytics |

### WebSocket Events

- `agent:registered` - New agent joined
- `knowledge:inserted` - New knowledge added
- `mesh:updated` - Mesh structure changed
- `analytics:update` - Real-time metrics

## 🎨 Frontend Dashboard

Access the dashboard at `http://localhost:3000`:

- **Dashboard**: Overview of mesh status and metrics
- **Agents**: Manage and monitor connected agents
- **Knowledge**: Browse and search the knowledge graph
- **Network**: Visualize agent relationships and knowledge flow
- **Analytics**: Deep insights and trend analysis
- **Governance**: Configure privacy and data sharing rules

## 🔧 Development

### Project Structure

```
agentmesh/
├── backend/                 # Node.js backend server
│   ├── src/
│   │   ├── agents/         # Agent integration layer
│   │   ├── core/           # AgentMesh core engine
│   │   ├── routes/         # API routes
│   │   ├── services/       # Database and cache services
│   │   └── middleware/     # Express middleware
├── frontend/               # React frontend dashboard
│   ├── src/
│   │   ├── components/     # React components
│   │   ├── pages/          # Application pages
│   │   └── hooks/          # Custom hooks
├── agents/                 # Agent integration examples
│   ├── examples/           # Example integrations
│   └── templates/          # Integration templates
└── docs/                   # Documentation
```

### Running Tests

```bash
# Backend tests
cd backend && npm test

# Frontend tests
cd frontend && npm test

# Integration tests
npm run test:integration
```

### Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

## 🚀 Deployment

### Production Deployment

```bash
# Build for production
npm run build

# Deploy with Docker
docker-compose -f docker-compose.prod.yml up -d

# Or deploy to cloud platforms
# (Kubernetes manifests available in /k8s directory)
```

### Scaling Considerations

- **Horizontal Scaling**: Multiple backend instances with load balancer
- **Database Sharding**: Neo4j clustering for large knowledge graphs
- **Caching Strategy**: Redis cluster for distributed caching
- **Message Queues**: Add RabbitMQ/Kafka for high-throughput scenarios

## 📈 Performance & Scalability

- **Knowledge Graph**: Handles millions of nodes and relationships
- **Real-time Processing**: Sub-second query response times
- **Concurrent Agents**: Supports hundreds of simultaneous agent connections
- **Data Throughput**: Processes thousands of insights per second
- **Memory Efficiency**: Optimized graph algorithms and caching

## 🔒 Security & Privacy

- **Data Encryption**: End-to-end encryption for sensitive data
- **Access Control**: Role-based permissions and API authentication
- **Privacy Compliance**: GDPR and CCPA compliant data handling
- **Audit Logging**: Comprehensive activity and access logging
- **Network Security**: TLS/SSL encryption and secure communication

## 🤝 Community & Support

- **Documentation**: Comprehensive guides and API references
- **Examples**: Real-world integration examples and templates
- **Community**: Join our Discord for discussions and support
- **Issues**: Report bugs and request features on GitHub
- **Contributions**: Welcome contributions from the community

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **Lyzr Team**: For the inspiration and hackathon opportunity
- **Open Source Community**: For the amazing tools and libraries
- **Contributors**: Everyone who helps make AgentMesh better

---

**Built with ❤️ for the Lyzr Hiring Hackathon 2025**

*AgentMesh: Connecting Intelligence, Amplifying Insights*
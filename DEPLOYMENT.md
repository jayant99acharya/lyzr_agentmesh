# AgentMesh Deployment Guide

## Overview

This guide provides comprehensive instructions for deploying AgentMesh in various environments, from local development to production deployment.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Local Development Setup](#local-development-setup)
3. [Docker Deployment](#docker-deployment)
4. [Production Deployment](#production-deployment)
5. [Environment Configuration](#environment-configuration)
6. [Monitoring and Maintenance](#monitoring-and-maintenance)
7. [Troubleshooting](#troubleshooting)

## Prerequisites

### System Requirements

- **Node.js**: Version 18.x or higher
- **Docker**: Version 20.x or higher
- **Docker Compose**: Version 2.x or higher
- **Git**: Latest version
- **Memory**: Minimum 4GB RAM (8GB recommended)
- **Storage**: Minimum 10GB free space

### Required Services

- **Neo4j**: Graph database for knowledge storage
- **Redis**: Caching and session management
- **Network**: Ports 3000, 5000, 7687, 6379 available

## Local Development Setup

### 1. Clone Repository

```bash
git clone <repository-url>
cd agentmesh
```

### 2. Environment Configuration

```bash
# Copy environment template
cp backend/.env.example backend/.env

# Edit configuration
nano backend/.env
```

### 3. Install Dependencies

```bash
# Install root dependencies
npm install

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 4. Database Setup

#### Option A: Local Installation

```bash
# Install Neo4j
# macOS
brew install neo4j

# Ubuntu/Debian
sudo apt-get install neo4j

# Start Neo4j
neo4j start

# Install Redis
# macOS
brew install redis

# Ubuntu/Debian
sudo apt-get install redis-server

# Start Redis
redis-server
```

#### Option B: Docker Services Only

```bash
# Start only databases
docker-compose up neo4j redis -d
```

### 5. Start Development Servers

```bash
# Terminal 1: Backend
cd backend
npm run dev

# Terminal 2: Frontend
cd frontend
npm start
```

### 6. Verify Installation

- Frontend: http://localhost:3000
- Backend API: http://localhost:5000
- Neo4j Browser: http://localhost:7474
- Redis CLI: `redis-cli ping`

## Docker Deployment

### 1. Complete Stack Deployment

```bash
# Build and start all services
docker-compose up --build

# Run in background
docker-compose up -d --build
```

### 2. Individual Service Management

```bash
# Start specific services
docker-compose up neo4j redis -d

# View logs
docker-compose logs -f backend
docker-compose logs -f frontend

# Stop services
docker-compose down

# Remove volumes (data loss)
docker-compose down -v
```

### 3. Production Docker Configuration

Create `docker-compose.prod.yml`:

```yaml
version: '3.8'

services:
  neo4j:
    image: neo4j:5.15
    environment:
      - NEO4J_AUTH=neo4j/your-secure-password
      - NEO4J_PLUGINS=["apoc"]
      - NEO4J_dbms_security_procedures_unrestricted=apoc.*
    volumes:
      - neo4j_data:/data
      - neo4j_logs:/logs
    ports:
      - "7687:7687"
    restart: unless-stopped

  redis:
    image: redis:7-alpine
    command: redis-server --requirepass your-redis-password
    volumes:
      - redis_data:/data
    ports:
      - "6379:6379"
    restart: unless-stopped

  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    environment:
      - NODE_ENV=production
      - NEO4J_PASSWORD=your-secure-password
      - REDIS_PASSWORD=your-redis-password
    ports:
      - "5000:5000"
    depends_on:
      - neo4j
      - redis
    restart: unless-stopped

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
    ports:
      - "80:80"
    depends_on:
      - backend
    restart: unless-stopped

volumes:
  neo4j_data:
  neo4j_logs:
  redis_data:
```

## Production Deployment

### 1. Cloud Platform Deployment

#### AWS ECS/Fargate

```bash
# Install AWS CLI and configure
aws configure

# Create ECS cluster
aws ecs create-cluster --cluster-name agentmesh-cluster

# Deploy using Docker Compose
docker context create ecs agentmesh-context
docker context use agentmesh-context
docker compose up
```

#### Google Cloud Run

```bash
# Install gcloud CLI
gcloud auth login

# Build and push images
docker build -t gcr.io/PROJECT_ID/agentmesh-backend ./backend
docker build -t gcr.io/PROJECT_ID/agentmesh-frontend ./frontend

docker push gcr.io/PROJECT_ID/agentmesh-backend
docker push gcr.io/PROJECT_ID/agentmesh-frontend

# Deploy services
gcloud run deploy agentmesh-backend --image gcr.io/PROJECT_ID/agentmesh-backend
gcloud run deploy agentmesh-frontend --image gcr.io/PROJECT_ID/agentmesh-frontend
```

#### Azure Container Instances

```bash
# Install Azure CLI
az login

# Create resource group
az group create --name agentmesh-rg --location eastus

# Deploy container group
az container create --resource-group agentmesh-rg --file docker-compose.yml
```

### 2. Kubernetes Deployment

Create `k8s/` directory with manifests:

```yaml
# k8s/namespace.yaml
apiVersion: v1
kind: Namespace
metadata:
  name: agentmesh

---
# k8s/configmap.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: agentmesh-config
  namespace: agentmesh
data:
  NODE_ENV: "production"
  NEO4J_URI: "bolt://neo4j:7687"
  REDIS_URL: "redis://redis:6379"

---
# k8s/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: agentmesh-backend
  namespace: agentmesh
spec:
  replicas: 3
  selector:
    matchLabels:
      app: agentmesh-backend
  template:
    metadata:
      labels:
        app: agentmesh-backend
    spec:
      containers:
      - name: backend
        image: agentmesh/backend:latest
        ports:
        - containerPort: 5000
        envFrom:
        - configMapRef:
            name: agentmesh-config
```

Deploy:

```bash
kubectl apply -f k8s/
```

### 3. Reverse Proxy Configuration

#### Nginx

```nginx
# /etc/nginx/sites-available/agentmesh
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    location /api {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header Host $host;
    }
}
```

#### Apache

```apache
# /etc/apache2/sites-available/agentmesh.conf
<VirtualHost *:80>
    ServerName your-domain.com
    
    ProxyPreserveHost On
    ProxyRequests Off
    
    ProxyPass /api http://localhost:5000/
    ProxyPassReverse /api http://localhost:5000/
    
    ProxyPass / http://localhost:3000/
    ProxyPassReverse / http://localhost:3000/
</VirtualHost>
```

## Environment Configuration

### Development Environment

```bash
# backend/.env
NODE_ENV=development
PORT=5000
NEO4J_URI=bolt://localhost:7687
NEO4J_USERNAME=neo4j
NEO4J_PASSWORD=agentmesh123
REDIS_URL=redis://localhost:6379
LOG_LEVEL=debug
DEBUG_MODE=true
```

### Production Environment

```bash
# backend/.env
NODE_ENV=production
PORT=5000
NEO4J_URI=bolt://neo4j:7687
NEO4J_USERNAME=neo4j
NEO4J_PASSWORD=${NEO4J_PASSWORD}
REDIS_URL=redis://redis:6379
LOG_LEVEL=warn
DEBUG_MODE=false
JWT_SECRET=${JWT_SECRET}
ENCRYPTION_KEY=${ENCRYPTION_KEY}
```

### Security Configuration

```bash
# Generate secure secrets
openssl rand -hex 32  # JWT_SECRET
openssl rand -hex 32  # ENCRYPTION_KEY

# Set environment variables
export JWT_SECRET="your-generated-jwt-secret"
export ENCRYPTION_KEY="your-generated-encryption-key"
export NEO4J_PASSWORD="your-secure-neo4j-password"
```

## Monitoring and Maintenance

### 1. Health Checks

```bash
# Backend health
curl http://localhost:5000/health

# Database connectivity
curl http://localhost:5000/api/health/database

# Cache connectivity
curl http://localhost:5000/api/health/cache
```

### 2. Log Management

```bash
# View application logs
docker-compose logs -f backend
docker-compose logs -f frontend

# Neo4j logs
docker-compose exec neo4j cat /logs/neo4j.log

# Redis logs
docker-compose logs redis
```

### 3. Database Backup

```bash
# Neo4j backup
docker-compose exec neo4j neo4j-admin dump --database=neo4j --to=/backups/neo4j-backup.dump

# Redis backup
docker-compose exec redis redis-cli BGSAVE
```

### 4. Performance Monitoring

```bash
# System resources
docker stats

# Database performance
docker-compose exec neo4j cypher-shell "CALL dbms.queryJmx('org.neo4j:instance=kernel#0,name=Transactions') YIELD attributes RETURN attributes.NumberOfOpenTransactions;"

# Cache performance
docker-compose exec redis redis-cli info stats
```

## Troubleshooting

### Common Issues

#### 1. Port Conflicts

```bash
# Check port usage
lsof -i :3000
lsof -i :5000
lsof -i :7687
lsof -i :6379

# Kill processes
kill -9 <PID>
```

#### 2. Database Connection Issues

```bash
# Test Neo4j connection
docker-compose exec neo4j cypher-shell -u neo4j -p agentmesh123

# Test Redis connection
docker-compose exec redis redis-cli ping
```

#### 3. Memory Issues

```bash
# Increase Docker memory limits
# Docker Desktop > Settings > Resources > Memory

# Monitor memory usage
docker stats --format "table {{.Container}}\t{{.CPUPerc}}\t{{.MemUsage}}"
```

#### 4. Build Failures

```bash
# Clean Docker cache
docker system prune -a

# Rebuild without cache
docker-compose build --no-cache

# Check build logs
docker-compose build backend 2>&1 | tee build.log
```

### Performance Optimization

#### 1. Database Optimization

```cypher
// Create indexes
CREATE INDEX agent_id_index FOR (a:Agent) ON (a.id);
CREATE INDEX knowledge_type_index FOR (k:Knowledge) ON (k.type);
CREATE INDEX relationship_weight_index FOR ()-[r:RELATES_TO]-() ON (r.weight);
```

#### 2. Cache Configuration

```bash
# Redis optimization
redis-cli CONFIG SET maxmemory 2gb
redis-cli CONFIG SET maxmemory-policy allkeys-lru
```

#### 3. Application Tuning

```javascript
// backend/src/config/performance.ts
export const performanceConfig = {
  maxConnections: process.env.NODE_ENV === 'production' ? 100 : 10,
  queryTimeout: 30000,
  cacheTimeout: 3600,
  rateLimitWindow: 60000,
  rateLimitMax: process.env.NODE_ENV === 'production' ? 1000 : 100
};
```

## Security Considerations

### 1. Network Security

```bash
# Firewall configuration
ufw allow 22    # SSH
ufw allow 80    # HTTP
ufw allow 443   # HTTPS
ufw deny 7687   # Neo4j (internal only)
ufw deny 6379   # Redis (internal only)
```

### 2. SSL/TLS Configuration

```bash
# Generate SSL certificates
certbot --nginx -d your-domain.com

# Update Nginx configuration for HTTPS
# Redirect HTTP to HTTPS
```

### 3. Environment Security

```bash
# Secure environment files
chmod 600 backend/.env
chown root:root backend/.env

# Use secrets management
# AWS Secrets Manager, Azure Key Vault, etc.
```

## Backup and Recovery

### 1. Automated Backups

```bash
#!/bin/bash
# backup.sh
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups/$DATE"

mkdir -p $BACKUP_DIR

# Neo4j backup
docker-compose exec neo4j neo4j-admin dump --database=neo4j --to=/backups/neo4j-$DATE.dump

# Redis backup
docker-compose exec redis redis-cli --rdb /backups/redis-$DATE.rdb

# Application backup
tar -czf $BACKUP_DIR/application-$DATE.tar.gz ./backend ./frontend

echo "Backup completed: $BACKUP_DIR"
```

### 2. Recovery Procedures

```bash
#!/bin/bash
# restore.sh
BACKUP_DATE=$1

# Stop services
docker-compose down

# Restore Neo4j
docker-compose exec neo4j neo4j-admin load --database=neo4j --from=/backups/neo4j-$BACKUP_DATE.dump --force

# Restore Redis
docker-compose exec redis redis-cli --rdb /backups/redis-$BACKUP_DATE.rdb

# Start services
docker-compose up -d

echo "Recovery completed from: $BACKUP_DATE"
```

## Support and Maintenance

### Regular Maintenance Tasks

1. **Weekly**: Review logs, check disk space, update dependencies
2. **Monthly**: Database optimization, backup verification, security updates
3. **Quarterly**: Performance review, capacity planning, disaster recovery testing

### Getting Help

- **Documentation**: Check README.md and CONTRIBUTING.md
- **Issues**: Create GitHub issues for bugs and feature requests
- **Community**: Join our Discord/Slack community
- **Enterprise**: Contact support@agentmesh.dev

---

**Last Updated**: 2025-01-16
**Version**: 1.0.0
#!/bin/bash

# AgentMesh Deployment Script
# This script sets up and deploys the complete AgentMesh system

set -e

echo "🚀 AgentMesh Deployment Script"
echo "================================"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

print_header() {
    echo -e "${BLUE}$1${NC}"
}

# Check prerequisites
check_prerequisites() {
    print_header "Checking Prerequisites..."
    
    # Check Docker
    if ! command -v docker &> /dev/null; then
        print_error "Docker is not installed. Please install Docker first."
        exit 1
    fi
    
    # Check Docker Compose
    if ! command -v docker-compose &> /dev/null; then
        print_error "Docker Compose is not installed. Please install Docker Compose first."
        exit 1
    fi
    
    # Check Node.js
    if ! command -v node &> /dev/null; then
        print_warning "Node.js is not installed. Docker will be used for all services."
    else
        NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
        if [ "$NODE_VERSION" -lt 18 ]; then
            print_warning "Node.js version is less than 18. Consider upgrading."
        fi
    fi
    
    print_status "Prerequisites check completed."
}

# Setup environment files
setup_environment() {
    print_header "Setting up Environment..."
    
    # Backend environment
    if [ ! -f "backend/.env" ]; then
        print_status "Creating backend .env file..."
        cat > backend/.env << EOF
NODE_ENV=production
PORT=5000
NEO4J_URI=bolt://neo4j:7687
NEO4J_USERNAME=neo4j
NEO4J_PASSWORD=agentmesh123
REDIS_URL=redis://redis:6379
FRONTEND_URL=http://localhost:3000
LOG_LEVEL=info

# Optional: Add your API keys here
# LYZR_API_KEY=your_lyzr_api_key
# LANGCHAIN_API_KEY=your_langchain_api_key
# CREWAI_API_KEY=your_crewai_api_key
# OPENAI_API_KEY=your_openai_api_key
EOF
    else
        print_status "Backend .env file already exists."
    fi
    
    # Frontend environment
    if [ ! -f "frontend/.env" ]; then
        print_status "Creating frontend .env file..."
        cat > frontend/.env << EOF
REACT_APP_API_URL=http://localhost:5000
REACT_APP_WS_URL=ws://localhost:5000
EOF
    else
        print_status "Frontend .env file already exists."
    fi
    
    print_status "Environment setup completed."
}

# Build and start services
deploy_services() {
    print_header "Deploying AgentMesh Services..."
    
    # Stop any existing services
    print_status "Stopping existing services..."
    docker-compose down --remove-orphans
    
    # Build and start services
    print_status "Building and starting services..."
    docker-compose up -d --build
    
    # Wait for services to be ready
    print_status "Waiting for services to be ready..."
    sleep 30
    
    # Check service health
    check_service_health
}

# Check service health
check_service_health() {
    print_header "Checking Service Health..."
    
    # Check Neo4j
    print_status "Checking Neo4j..."
    if curl -f http://localhost:7474 > /dev/null 2>&1; then
        print_status "✅ Neo4j is running"
    else
        print_warning "⚠️  Neo4j may not be ready yet"
    fi
    
    # Check Redis
    print_status "Checking Redis..."
    if docker exec agentmesh-redis redis-cli ping > /dev/null 2>&1; then
        print_status "✅ Redis is running"
    else
        print_warning "⚠️  Redis may not be ready yet"
    fi
    
    # Check Backend API
    print_status "Checking Backend API..."
    sleep 10  # Give backend more time to start
    if curl -f http://localhost:5000/health > /dev/null 2>&1; then
        print_status "✅ Backend API is running"
    else
        print_warning "⚠️  Backend API may not be ready yet"
    fi
    
    # Check Frontend
    print_status "Checking Frontend..."
    if curl -f http://localhost:3000 > /dev/null 2>&1; then
        print_status "✅ Frontend is running"
    else
        print_warning "⚠️  Frontend may not be ready yet"
    fi
}

# Run example agents
run_examples() {
    print_header "Running Example Agents..."
    
    # Check if Python is available
    if command -v python3 &> /dev/null; then
        print_status "Installing Python dependencies..."
        pip3 install requests asyncio > /dev/null 2>&1 || true
        
        print_status "Running Lyzr agent example..."
        cd agents/examples
        python3 lyzr_agent_example.py &
        LYZR_PID=$!
        cd ../..
        
        print_status "Example agents started. PID: $LYZR_PID"
        print_status "You can stop the example agents with: kill $LYZR_PID"
    else
        print_warning "Python3 not found. Skipping example agents."
    fi
}

# Display deployment summary
show_summary() {
    print_header "🎉 AgentMesh Deployment Complete!"
    echo ""
    echo "Services are now running:"
    echo "  📊 Frontend Dashboard: http://localhost:3000"
    echo "  🔌 Backend API:        http://localhost:5000"
    echo "  🗄️  Neo4j Browser:      http://localhost:7474"
    echo "  📈 API Health Check:   http://localhost:5000/health"
    echo ""
    echo "Default Neo4j Credentials:"
    echo "  Username: neo4j"
    echo "  Password: agentmesh123"
    echo ""
    echo "To view logs:"
    echo "  docker-compose logs -f"
    echo ""
    echo "To stop services:"
    echo "  docker-compose down"
    echo ""
    echo "📚 Documentation: See README.md for detailed usage instructions"
    echo "🔗 API Documentation: http://localhost:5000/api-docs (if available)"
    echo ""
    print_status "AgentMesh is ready for multi-agent intelligence! 🚀"
}

# Main deployment flow
main() {
    check_prerequisites
    setup_environment
    deploy_services
    
    # Optional: Run examples
    read -p "Do you want to run example agents? (y/n): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        run_examples
    fi
    
    show_summary
}

# Handle script interruption
trap 'print_error "Deployment interrupted. Cleaning up..."; docker-compose down; exit 1' INT

# Run main function
main "$@"
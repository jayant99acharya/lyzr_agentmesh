#!/bin/bash

# AgentMesh Local Development Startup Script
# This script starts the AgentMesh system locally without Docker

set -e

echo "🚀 Starting AgentMesh Locally"
echo "============================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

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
    
    # Check Node.js
    if ! command -v node &> /dev/null; then
        print_error "Node.js is not installed. Please install Node.js 18+ first."
        exit 1
    fi
    
    NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$NODE_VERSION" -lt 18 ]; then
        print_error "Node.js version is less than 18. Please upgrade to Node.js 18+."
        exit 1
    fi
    
    # Check npm
    if ! command -v npm &> /dev/null; then
        print_error "npm is not installed. Please install npm first."
        exit 1
    fi
    
    # Check Python (optional)
    if ! command -v python3 &> /dev/null; then
        print_warning "Python3 is not installed. Example agents won't work."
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
NODE_ENV=development
PORT=5000
NEO4J_URI=bolt://localhost:7687
NEO4J_USERNAME=neo4j
NEO4J_PASSWORD=agentmesh123
REDIS_URL=redis://localhost:6379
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

# Install dependencies with fallback options
install_dependencies() {
    print_header "Installing Dependencies..."
    
    # Install root dependencies
    print_status "Installing root dependencies..."
    npm install
    
    # Install backend dependencies
    print_status "Installing backend dependencies..."
    cd backend
    npm install
    cd ..
    
    # Install frontend dependencies with fallback
    print_status "Installing frontend dependencies..."
    cd frontend
    
    # Try normal install first
    if npm install; then
        print_status "Frontend dependencies installed successfully."
    else
        print_warning "Normal install failed, trying with --legacy-peer-deps..."
        if npm install --legacy-peer-deps; then
            print_status "Frontend dependencies installed with legacy peer deps."
        else
            print_error "Failed to install frontend dependencies. Please check the error above."
            cd ..
            exit 1
        fi
    fi
    
    cd ..
    print_status "Dependencies installation completed."
}

# Start infrastructure services
start_infrastructure() {
    print_header "Starting Infrastructure Services..."
    
    # Check if Docker is available for infrastructure
    if command -v docker-compose &> /dev/null; then
        print_status "Starting Neo4j and Redis with Docker..."
        docker-compose up -d neo4j redis
        
        print_status "Waiting for services to be ready..."
        sleep 15
        
        # Check Neo4j
        if curl -f http://localhost:7474 > /dev/null 2>&1; then
            print_status "✅ Neo4j is running at http://localhost:7474"
        else
            print_warning "⚠️  Neo4j may not be ready yet. Please check manually."
        fi
        
        # Check Redis
        if docker exec agentmesh-redis redis-cli ping > /dev/null 2>&1; then
            print_status "✅ Redis is running"
        else
            print_warning "⚠️  Redis may not be ready yet. Please check manually."
        fi
    else
        print_warning "Docker not available. Please start Neo4j and Redis manually:"
        echo "  Neo4j: Download from https://neo4j.com/download/"
        echo "  Redis: Download from https://redis.io/download"
        echo ""
        echo "Default Neo4j settings:"
        echo "  URI: bolt://localhost:7687"
        echo "  Username: neo4j"
        echo "  Password: agentmesh123"
        echo ""
        read -p "Press Enter when Neo4j and Redis are running..."
    fi
}

# Start backend
start_backend() {
    print_header "Starting Backend..."
    
    cd backend
    
    # Build TypeScript
    print_status "Building backend..."
    npm run build
    
    # Start backend in background
    print_status "Starting backend server..."
    npm start &
    BACKEND_PID=$!
    
    cd ..
    
    # Wait for backend to be ready
    print_status "Waiting for backend to be ready..."
    sleep 10
    
    if curl -f http://localhost:5000/health > /dev/null 2>&1; then
        print_status "✅ Backend is running at http://localhost:5000"
    else
        print_warning "⚠️  Backend may not be ready yet. Check logs if needed."
    fi
    
    echo $BACKEND_PID > .backend.pid
}

# Start frontend
start_frontend() {
    print_header "Starting Frontend..."
    
    cd frontend
    
    # Start frontend in background
    print_status "Starting frontend server..."
    BROWSER=none npm start &
    FRONTEND_PID=$!
    
    cd ..
    
    # Wait for frontend to be ready
    print_status "Waiting for frontend to be ready..."
    sleep 15
    
    if curl -f http://localhost:3000 > /dev/null 2>&1; then
        print_status "✅ Frontend is running at http://localhost:3000"
    else
        print_warning "⚠️  Frontend may not be ready yet. It should open automatically in your browser."
    fi
    
    echo $FRONTEND_PID > .frontend.pid
}

# Display summary
show_summary() {
    print_header "🎉 AgentMesh Started Successfully!"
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
    echo "To stop services:"
    echo "  ./scripts/stop-local.sh"
    echo ""
    echo "To run example agents:"
    echo "  cd agents/examples && python3 lyzr_agent_example.py"
    echo ""
    print_status "AgentMesh is ready for multi-agent intelligence! 🚀"
    echo ""
    print_status "Press Ctrl+C to stop all services"
}

# Cleanup function
cleanup() {
    print_header "Stopping AgentMesh..."
    
    if [ -f .backend.pid ]; then
        BACKEND_PID=$(cat .backend.pid)
        kill $BACKEND_PID 2>/dev/null || true
        rm .backend.pid
        print_status "Backend stopped"
    fi
    
    if [ -f .frontend.pid ]; then
        FRONTEND_PID=$(cat .frontend.pid)
        kill $FRONTEND_PID 2>/dev/null || true
        rm .frontend.pid
        print_status "Frontend stopped"
    fi
    
    # Stop Docker services if they were started
    if command -v docker-compose &> /dev/null; then
        docker-compose stop neo4j redis 2>/dev/null || true
        print_status "Infrastructure services stopped"
    fi
    
    print_status "AgentMesh stopped successfully"
    exit 0
}

# Handle script interruption
trap cleanup INT TERM

# Main execution
main() {
    check_prerequisites
    setup_environment
    install_dependencies
    start_infrastructure
    start_backend
    start_frontend
    show_summary
    
    # Keep script running
    while true; do
        sleep 1
    done
}

# Run main function
main "$@"
#!/bin/bash

# CloneGPT Quick Start Script
# This script automates the complete setup process

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Check prerequisites
check_prerequisites() {
    print_status "Checking prerequisites..."
    
    if ! command_exists node; then
        print_error "Node.js is not installed. Please install Node.js 18+ first."
        exit 1
    fi
    
    if ! command_exists npm; then
        print_error "npm is not installed. Please install npm first."
        exit 1
    fi
    
    if ! command_exists git; then
        print_error "Git is not installed. Please install Git first."
        exit 1
    fi
    
    # Check Node.js version
    NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$NODE_VERSION" -lt 18 ]; then
        print_error "Node.js version 18+ is required. Current version: $(node -v)"
        exit 1
    fi
    
    print_success "All prerequisites are installed"
}

# Setup environment file
setup_environment() {
    print_status "Setting up environment file..."
    
    if [ ! -f ".env.local" ]; then
        if [ -f ".env.local.example" ]; then
            cp .env.local.example .env.local
            print_success "Created .env.local from example"
            print_warning "Please update .env.local with your API keys and database URL"
        else
            print_warning ".env.local.example not found, skipping environment setup"
        fi
    else
        print_success ".env.local already exists"
    fi
}

# Install dependencies
install_dependencies() {
    print_status "Installing dependencies..."
    npm install
    print_success "Dependencies installed"
}

# Setup database
setup_database() {
    print_status "Setting up database..."
    
    # Generate Prisma client
    npm run db:generate
    
    # Try to setup database if DATABASE_URL is configured
    if grep -q "DATABASE_URL=" .env.local 2>/dev/null && ! grep -q "DATABASE_URL=\"\"" .env.local; then
        print_status "Database URL found, setting up database..."
        npm run db:push || print_warning "Database setup failed - please configure DATABASE_URL in .env.local"
        npm run db:seed || print_warning "Database seeding failed"
    else
        print_warning "DATABASE_URL not configured in .env.local - skipping database setup"
    fi
    
    print_success "Database setup completed"
}

# Run quality checks
run_checks() {
    print_status "Running quality checks..."
    
    # Type checking
    npm run type-check || print_warning "Type checking failed"
    
    # Linting
    npm run lint:fix || print_warning "Linting failed"
    
    # Tests
    npm run test || print_warning "Some tests failed"
    
    print_success "Quality checks completed"
}

# Build application
build_application() {
    print_status "Building application..."
    npm run build
    print_success "Application built successfully"
}

# Setup git hooks
setup_git_hooks() {
    print_status "Setting up git hooks..."
    
    if [ -d ".git" ]; then
        echo "#!/bin/sh" > .git/hooks/pre-commit
        echo "npm run pre-commit" >> .git/hooks/pre-commit
        chmod +x .git/hooks/pre-commit
        print_success "Git hooks installed"
    else
        print_warning "Not a git repository - skipping git hooks"
    fi
}

# Main setup function
main() {
    echo ""
    echo "🚀 CloneGPT Quick Start Setup"
    echo "=============================="
    echo ""
    
    check_prerequisites
    setup_environment
    install_dependencies
    setup_database
    run_checks
    build_application
    setup_git_hooks
    
    echo ""
    echo "🎉 Setup completed successfully!"
    echo ""
    echo "📋 Next steps:"
    echo "1. Update .env.local with your API keys and database URL"
    echo "2. Run 'npm run dev' or 'make dev' to start development server"
    echo "3. Visit http://localhost:3000 to see your application"
    echo "4. Run 'npm run health' to check system health"
    echo ""
    echo "📚 Available commands:"
    echo "  make help          - Show all available commands"
    echo "  make dev           - Start development server"
    echo "  make test          - Run tests"
    echo "  make health        - Run health check"
    echo "  make deploy-prod   - Deploy to production"
    echo ""
    
    # Ask if user wants to start development server
    read -p "Would you like to start the development server now? (y/n): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        print_status "Starting development server..."
        npm run dev
    fi
}

# Run main function
main "$@"
# CloneGPT Automation Makefile

.PHONY: help setup dev build test deploy clean docker health backup monitor

# Default target
help: ## Show this help message
	@echo "CloneGPT Development Commands:"
	@echo ""
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'

# Development Commands
setup: ## Complete project setup
	@echo "🚀 Setting up CloneGPT project..."
	@node scripts/setup-project.js

dev: ## Start development server
	@echo "🔥 Starting development server..."
	@npm run dev

fresh: ## Fresh install and setup
	@echo "🧹 Fresh installation..."
	@npm run fresh

# Build Commands
build: ## Build for production
	@echo "🏗️  Building for production..."
	@npm run build

check: ## Run all checks (type, lint, test)
	@echo "🔍 Running all checks..."
	@npm run check

check-fix: ## Run checks and fix issues
	@echo "🔧 Running checks and fixing issues..."
	@npm run check:fix

# Testing Commands
test: ## Run tests
	@echo "🧪 Running tests..."
	@npm run test

test-watch: ## Run tests in watch mode
	@echo "👀 Running tests in watch mode..."
	@npm run test:watch

test-e2e: ## Run E2E tests
	@echo "🎭 Running E2E tests..."
	@npm run test:e2e

test-all: ## Run all tests
	@echo "🧪 Running all tests..."
	@npm run test && npm run test:e2e

# Database Commands
db-setup: ## Setup database
	@echo "🗄️  Setting up database..."
	@npm run db:setup

db-reset: ## Reset database
	@echo "🔄 Resetting database..."
	@npm run db:reset

db-studio: ## Open Prisma Studio
	@echo "🎨 Opening Prisma Studio..."
	@npm run db:studio

db-backup: ## Backup database
	@echo "💾 Backing up database..."
	@npm run backup

# Deployment Commands
deploy-preview: ## Deploy to preview
	@echo "🚀 Deploying to preview..."
	@npm run deploy:preview

deploy-prod: ## Deploy to production
	@echo "🚀 Deploying to production..."
	@node scripts/deploy-automation.js production

deploy-auto: ## Automated deployment with checks
	@echo "🤖 Running automated deployment..."
	@node scripts/deploy-automation.js

# Docker Commands
docker-build: ## Build Docker image
	@echo "🐳 Building Docker image..."
	@npm run docker:build

docker-run: ## Run Docker container
	@echo "🐳 Running Docker container..."
	@npm run docker:run

docker-dev: ## Start development with Docker Compose
	@echo "🐳 Starting development environment..."
	@npm run docker:dev

docker-stop: ## Stop Docker containers
	@echo "🛑 Stopping Docker containers..."
	@npm run docker:stop

# Monitoring Commands
health: ## Run health check
	@echo "🏥 Running health check..."
	@npm run health

monitor: ## Start monitoring
	@echo "📊 Starting monitoring..."
	@npm run monitor

# Maintenance Commands
clean: ## Clean build artifacts
	@echo "🧹 Cleaning build artifacts..."
	@npm run clean

logs: ## Show application logs
	@echo "📋 Showing logs..."
	@tail -f logs/*.log 2>/dev/null || echo "No log files found"

backup: ## Create backup
	@echo "💾 Creating backup..."
	@npm run backup

# Quality Commands
lint: ## Lint code
	@echo "🔍 Linting code..."
	@npm run lint

lint-fix: ## Fix linting issues
	@echo "🔧 Fixing linting issues..."
	@npm run lint:fix

type-check: ## Check TypeScript types
	@echo "📝 Checking TypeScript types..."
	@npm run type-check

# Git Commands
git-hooks: ## Setup git hooks
	@echo "🪝 Setting up git hooks..."
	@echo "#!/bin/sh\nnpm run pre-commit" > .git/hooks/pre-commit
	@chmod +x .git/hooks/pre-commit
	@echo "✅ Git hooks installed"

# Environment Commands
env-check: ## Check environment variables
	@echo "🔍 Checking environment variables..."
	@node -e "console.log('DATABASE_URL:', process.env.DATABASE_URL ? '✅ Set' : '❌ Missing'); console.log('NEXTAUTH_SECRET:', process.env.NEXTAUTH_SECRET ? '✅ Set' : '❌ Missing'); console.log('OPENAI_API_KEY:', process.env.OPENAI_API_KEY ? '✅ Set' : '❌ Missing');"

env-example: ## Create .env.local from example
	@echo "📝 Creating .env.local from example..."
	@cp .env.local.example .env.local 2>/dev/null || echo ".env.local.example not found"
	@echo "✅ Please update .env.local with your values"

# Performance Commands
analyze: ## Analyze bundle size
	@echo "📊 Analyzing bundle size..."
	@npm run analyze

lighthouse: ## Run Lighthouse audit
	@echo "🔍 Running Lighthouse audit..."
	@npx lighthouse http://localhost:3000 --output html --output-path ./lighthouse-report.html
	@echo "📊 Report saved to lighthouse-report.html"

# Security Commands
security-audit: ## Run security audit
	@echo "🔒 Running security audit..."
	@npm audit --audit-level moderate

security-fix: ## Fix security vulnerabilities
	@echo "🔧 Fixing security vulnerabilities..."
	@npm audit fix

# Complete workflows
full-setup: env-example setup git-hooks ## Complete setup with git hooks
	@echo "🎉 Full setup completed!"

pre-deploy: check build health ## Pre-deployment checks
	@echo "✅ Pre-deployment checks passed!"

ci: check test build ## CI pipeline
	@echo "✅ CI pipeline completed!"

# Development workflow
work: fresh dev ## Fresh start and development

# Production workflow  
prod: pre-deploy deploy-prod ## Full production deployment
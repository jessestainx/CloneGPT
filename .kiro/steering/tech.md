# Technology Stack & Build System

## Core Stack
- **Framework**: Next.js 14 with App Router
- **Language**: TypeScript (strict mode enabled)
- **Styling**: Tailwind CSS with custom theme extensions
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: NextAuth.js with multiple providers
- **AI Integration**: OpenAI GPT-4 Turbo
- **Payment Processing**: Stripe
- **Deployment**: Vercel (primary), supports Netlify/AWS

## Key Libraries
- **UI Components**: Lucide React icons, React Hot Toast
- **Data Fetching**: SWR for client-side caching
- **Validation**: Zod for schema validation
- **Testing**: Jest with React Testing Library
- **Web Scraping**: Playwright for browser automation
- **Charts**: Recharts for analytics dashboards

## Development Commands

### Quick Start (Recommended)
```bash
# Complete setup (first time)
make setup                 # OR npm run setup

# Daily development
make dev                   # OR npm run dev

# Fresh restart
make fresh                 # OR npm run fresh
```

### Manual Commands
```bash
# Development
npm run dev                # Start development server
npm run build             # Build for production (includes Prisma generate)
npm run start             # Start production server
npm run lint              # Run ESLint
npm run lint:fix          # Fix linting issues
npm run type-check        # TypeScript type checking

# Database
npm run db:setup          # Initialize database
npm run db:generate       # Generate Prisma client
npm run db:push           # Push schema changes
npm run db:migrate        # Run migrations
npm run db:studio         # Open Prisma Studio
npm run db:seed           # Seed database
npm run db:reset          # Reset and reseed database
npm run db:backup         # Backup database

# Testing
npm run test              # Run tests
npm run test:watch        # Run tests in watch mode
npm run test:coverage     # Run tests with coverage
npm run test:e2e          # Run E2E tests with Playwright

# Quality Checks
npm run check             # Run all checks (type, lint, test)
npm run check:fix         # Run checks and fix issues
npm run pre-commit        # Pre-commit checks

# Deployment
npm run deploy            # Deploy to Vercel production
npm run deploy:preview    # Deploy to preview
npm run pre-deploy        # Pre-deployment checks

# Monitoring & Health
npm run health            # Run health check
npm run monitor           # Start monitoring
npm run backup            # Create backup

# Docker
npm run docker:build     # Build Docker image
npm run docker:run       # Run Docker container
npm run docker:dev       # Start with Docker Compose
npm run docker:stop      # Stop Docker containers

# Analysis
npm run analyze          # Bundle size analysis
```

### Makefile Commands (Simplified)
```bash
# Setup & Development
make setup               # Complete project setup
make dev                 # Start development
make fresh               # Fresh install and setup

# Quality & Testing
make check               # Run all checks
make test                # Run tests
make test-all            # Run all tests including E2E

# Database
make db-setup            # Setup database
make db-reset            # Reset database
make db-backup           # Backup database

# Deployment
make deploy-preview      # Deploy to preview
make deploy-prod         # Deploy to production
make deploy-auto         # Automated deployment with checks

# Docker
make docker-build        # Build Docker image
make docker-dev          # Start development environment

# Monitoring
make health              # Health check
make monitor             # Start monitoring

# Maintenance
make clean               # Clean build artifacts
make backup              # Create backup
```

## Architecture Patterns
- **Database**: Singleton Prisma client with connection pooling
- **API Routes**: RESTful with middleware for auth, rate limiting, security
- **Error Handling**: Centralized error boundary with structured logging
- **State Management**: React Context + SWR for server state
- **Security**: Rate limiting, IP blocking, CORS, security headers
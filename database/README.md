# CloneGPT Database Migration System

This directory contains the comprehensive database migration and seeding system for CloneGPT.

## Overview

The migration system provides:
- **Automated migrations** using Prisma and custom SQL
- **Data seeding** for initial and test data
- **Backup and restore** functionality
- **Health monitoring** and statistics
- **Development utilities** for database management

## Directory Structure

```
database/
├── migrations/           # SQL migration files
│   ├── 001_initial.sql
│   └── 002_comprehensive_schema.sql
├── schema.sql           # Legacy schema file
├── setup.md            # Setup documentation
└── README.md           # This file

lib/database/
└── migrations.ts       # TypeScript migration system

scripts/
├── setup-database.js   # Main setup script
├── migrate.js          # Migration CLI wrapper
├── run-sql-migrations.js # SQL migration runner
├── test-migrations.js  # Test suite
├── seed.js            # Legacy seed script
├── backup-database.js  # Legacy backup script
└── restore-database.js # Legacy restore script
```

## Quick Start

### Initial Setup
```bash
# Complete database setup (recommended for first time)
npm run db:setup

# Or step by step:
npm run db:generate    # Generate Prisma client
npm run db:push        # Push schema to database
npm run db:migrate:sql # Run custom SQL migrations
npm run db:seed        # Seed initial data
```

### Daily Development
```bash
npm run db:migrate     # Run pending migrations
npm run db:seed:test   # Add test data
npm run dev           # Start development server
```

## Migration Commands

### Core Migration Commands
```bash
# Run all pending migrations
npm run db:migrate

# Create new Prisma migration
npm run db:migrate:create

# Run SQL migrations only
npm run db:migrate:sql

# Check migration status
npm run db:migrate:status
```

### Data Management
```bash
# Seed initial system data
npm run db:seed

# Seed test/demo data (development only)
npm run db:seed:test

# Reset database (development only)
npm run db:reset
```

### Backup and Restore
```bash
# Create backup
npm run db:backup

# Create compressed backup
npm run db:backup:compress

# Restore from backup
npm run db:restore <backup-file>

# Clean old backups
npm run db:clean
```

### Monitoring and Health
```bash
# Check database health
npm run db:health

# Show database statistics
npm run db:stats

# Test migration system
npm run db:test
```

## Migration System Components

### 1. Prisma Migrations
- Handles schema changes and type generation
- Located in `prisma/migrations/`
- Managed by Prisma CLI

### 2. Custom SQL Migrations
- Additional schema modifications
- Located in `database/migrations/`
- Executed by `scripts/run-sql-migrations.js`

### 3. Data Seeding
- **Initial Data**: System integrations, feature flags
- **Test Data**: Demo users, projects, analyses
- Environment-aware (production vs development)

### 4. Backup System
- JSON format with full data export
- Compression support
- Automatic cleanup of old backups

## TypeScript Migration API

The migration system provides a TypeScript API in `lib/database/migrations.ts`:

```typescript
import { 
  DatabaseMigrator, 
  DatabaseSeeder, 
  DatabaseBackup, 
  DatabaseHealth 
} from '@/lib/database/migrations';

// Run migrations
const result = await DatabaseMigrator.runMigrations();

// Seed data
await DatabaseSeeder.seedInitialData();
await DatabaseSeeder.seedTestData();

// Create backup
await DatabaseBackup.createBackup(true); // compressed

// Check health
const health = await DatabaseHealth.checkHealth();
```

## CLI Usage

The migration system includes a CLI interface:

```bash
# Direct TypeScript execution
npx tsx lib/database/migrations.ts --help

# Available commands:
npx tsx lib/database/migrations.ts --migrate
npx tsx lib/database/migrations.ts --seed-initial
npx tsx lib/database/migrations.ts --seed-test
npx tsx lib/database/migrations.ts --backup --compress
npx tsx lib/database/migrations.ts --restore backup.json
npx tsx lib/database/migrations.ts --health
npx tsx lib/database/migrations.ts --stats
```

## Environment Configuration

Required environment variables:

```env
# Database connection
DATABASE_URL="postgresql://user:password@localhost:5432/clonegpt"
SHADOW_DATABASE_URL="postgresql://user:password@localhost:5432/clonegpt_shadow"

# Optional: for enhanced features
NODE_ENV="development"  # Controls test data seeding
```

## Database Schema

The system manages these main tables:

### Core Tables
- `users` - User accounts and profiles
- `projects` - User projects and applications
- `analyses` - App analysis results
- `deployments` - Deployment tracking

### Integration Tables
- `integrations` - External service configurations
- `webhook_events` - Webhook event processing
- `api_keys` - API key management

### System Tables
- `feature_flags` - Feature flag management
- `audit_logs` - User activity tracking
- `error_logs` - Error tracking and monitoring
- `system_metrics` - Performance metrics

### Authentication Tables (NextAuth.js)
- `accounts` - OAuth account linking
- `sessions` - User sessions
- `verification_tokens` - Email verification

## Development Workflow

### Adding New Migrations

1. **Prisma Schema Changes**:
   ```bash
   # Edit prisma/schema.prisma
   npm run db:migrate:create -- --name add_new_feature
   ```

2. **Custom SQL Changes**:
   ```bash
   # Create new file: database/migrations/003_new_feature.sql
   npm run db:migrate:sql
   ```

### Testing Changes

```bash
# Test the migration system
npm run db:test

# Reset and test full setup
npm run db:reset
npm run db:setup
```

### Production Deployment

```bash
# Pre-deployment checks
npm run db:health
npm run db:backup

# Deploy migrations
npm run db:migrate

# Verify deployment
npm run db:stats
```

## Troubleshooting

### Common Issues

1. **Connection Errors**:
   - Check `DATABASE_URL` environment variable
   - Ensure PostgreSQL is running
   - Verify database exists

2. **Migration Failures**:
   - Check migration logs for specific errors
   - Verify schema compatibility
   - Use `npm run db:migrate:status` to check state

3. **Seeding Issues**:
   - Ensure migrations are up to date
   - Check for data conflicts
   - Use `npm run db:reset` for clean slate

### Recovery Procedures

1. **Restore from Backup**:
   ```bash
   npm run db:restore <backup-file>
   ```

2. **Reset Database**:
   ```bash
   npm run db:reset --force
   npm run db:setup
   ```

3. **Manual Recovery**:
   ```bash
   # Connect to database directly
   npm run db:studio
   
   # Or use psql
   psql $DATABASE_URL
   ```

## Best Practices

### Migration Guidelines
- Always backup before major changes
- Test migrations in development first
- Keep migrations small and focused
- Document breaking changes

### Data Management
- Use transactions for complex operations
- Validate data integrity after migrations
- Monitor performance impact
- Clean up old data regularly

### Security
- Never commit sensitive data in migrations
- Use environment variables for credentials
- Audit database access regularly
- Encrypt sensitive backup data

## Support

For issues with the migration system:

1. Check the logs in migration output
2. Run `npm run db:test` to diagnose issues
3. Use `npm run db:health` to check database status
4. Review this documentation for common solutions

## Version History

- **v1.0.0**: Initial migration system with Prisma integration
- **v1.1.0**: Added custom SQL migration support
- **v1.2.0**: Enhanced backup and restore functionality
- **v1.3.0**: Added health monitoring and statistics
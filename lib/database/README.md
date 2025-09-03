# CloneGPT Database Migration System

This directory contains the comprehensive database migration system for CloneGPT, providing tools for schema management, data seeding, backups, and health monitoring.

## 🚀 Quick Start

```bash
# Setup database (first time)
npm run db:setup

# Run migrations
npm run db:migrate

# Seed initial data
npm run db:seed

# Seed test data (development only)
npm run db:seed:test

# Check database health
npm run db:health
```

## 📁 Files Overview

- **`migrations.ts`** - Main migration system with CLI interface
- **`migration-config.ts`** - Configuration settings for migrations
- **`README.md`** - This documentation file

## 🛠️ Available Commands

### Migration Commands

```bash
# Run all pending migrations
npm run db:migrate
npx tsx lib/database/migrations.ts --migrate

# Create new Prisma migration
npm run db:migrate:create

# Check migration status
npm run db:migrate:status
```

### Seeding Commands

```bash
# Seed initial system data (integrations, feature flags, etc.)
npm run db:seed
npx tsx lib/database/migrations.ts --seed-initial

# Seed test data (development only)
npm run db:seed:test
npx tsx lib/database/migrations.ts --seed-test
```

### Backup & Restore Commands

```bash
# Create database backup
npm run db:backup
npx tsx lib/database/migrations.ts --backup

# Create compressed backup
npm run db:backup:compress
npx tsx lib/database/migrations.ts --backup --compress

# Restore from backup
npm run db:restore <backup-file>
npx tsx lib/database/migrations.ts --restore backup_2024-01-01.json

# Clean old backups (keep 10 most recent)
npm run db:clean
npx tsx lib/database/migrations.ts --clean 10
```

### Health & Statistics Commands

```bash
# Perform database health check
npm run db:health
npx tsx lib/database/migrations.ts --health

# Show database statistics
npm run db:stats
npx tsx lib/database/migrations.ts --stats
```

### Utility Commands

```bash
# Reset database (development only)
npm run db:reset
npx tsx lib/database/migrations.ts --reset --force

# Open Prisma Studio
npm run db:studio

# Generate Prisma client
npm run db:generate
```

## 🔧 Configuration

The migration system can be configured through environment variables:

```env
# Backup settings
DB_BACKUP_MAX_COUNT=10
DB_BACKUP_COMPRESSION=true

# Migration settings
DB_MIGRATION_TIMEOUT=300000
DB_MIGRATION_RETRY_ATTEMPTS=3

# Seeding settings
DB_ENABLE_TEST_DATA=true
DB_TEST_DATA_SIZE=medium

# Health check settings
DB_HEALTH_CHECK_TIMEOUT=30000
```

## 📊 What Gets Seeded

### Initial Data (Production Safe)
- **Integrations**: OpenAI, Stripe, GitHub, Vercel, Resend, etc.
- **Feature Flags**: System feature toggles with rollout percentages
- **System Metrics**: Base metrics for monitoring

### Test Data (Development Only)
- **Demo User**: `demo@clonegpt.com` with admin role
- **Test Projects**: Sample projects with different statuses
- **Test Analyses**: Sample app analyses with realistic data
- **Test Subscriptions**: Active subscription for demo user

## 🗄️ Database Schema

The system manages the following main entities:

### Core Entities
- **Users**: User accounts and profiles
- **Projects**: User projects and their status
- **Analyses**: App analysis results
- **Subscriptions**: Payment and subscription data

### Integration Entities
- **Integrations**: External service configurations
- **API Keys**: User API keys for external access
- **Webhook Events**: Incoming webhook event logs

### System Entities
- **Feature Flags**: System feature toggles
- **System Metrics**: Application metrics and KPIs
- **Error Logs**: System error tracking
- **Audit Logs**: User activity tracking

## 🔍 Health Checks

The health check system monitors:

- **Database Connection**: Connectivity and response time
- **Table Counts**: Record counts for main tables
- **Recent Activity**: Activity in the last 24 hours
- **Integration Status**: Status of external integrations
- **Performance Metrics**: Query performance and response times

## 💾 Backup System

### Backup Features
- **Full Database Backup**: Complete data export in JSON format
- **Compression**: Optional gzip compression for smaller files
- **Checksums**: Data integrity verification
- **Metadata**: Backup information and statistics
- **Automatic Cleanup**: Remove old backups automatically

### Backup Format
```json
{
  "timestamp": "2024-01-01T12:00:00.000Z",
  "version": "1.0.0",
  "checksum": "abc123...",
  "data": {
    "users": [...],
    "projects": [...],
    "analyses": [...]
  },
  "metadata": {
    "totalRecords": 1000,
    "tables": ["users", "projects", "analyses"],
    "size": 1048576
  }
}
```

## 🚨 Error Handling

The migration system includes comprehensive error handling:

- **Retry Logic**: Automatic retries for transient failures
- **Rollback Support**: Ability to rollback failed migrations
- **Detailed Logging**: Comprehensive error logging and reporting
- **Graceful Degradation**: Continue operation when possible
- **Environment Protection**: Extra safety checks for production

## 🔒 Security Considerations

- **Production Safety**: Extra confirmations for destructive operations
- **Data Validation**: Input validation and sanitization
- **Backup Verification**: Checksum validation for backup integrity
- **Access Control**: Environment-based access restrictions
- **Audit Trail**: Complete audit log of all operations

## 📈 Performance Optimization

### Database Indexes
The system creates performance indexes for:
- Analysis scores (for ranking)
- Project status and creation date
- Subscription status and period
- Webhook processing status

### Full-Text Search
- PostgreSQL full-text search indexes
- Search across project names and descriptions
- Analysis title and URL search

### Query Optimization
- Efficient pagination queries
- Optimized aggregation queries
- Connection pooling and management

## 🧪 Testing

```bash
# Run migration tests
npm run db:test

# Test with different data sizes
DB_TEST_DATA_SIZE=small npm run db:seed:test
DB_TEST_DATA_SIZE=large npm run db:seed:test

# Test backup and restore
npm run db:backup
npm run db:restore backup_latest.json
```

## 🚀 Deployment

### Development Setup
```bash
# Complete setup
npm run setup

# Fresh installation
npm run fresh
```

### Production Deployment
```bash
# Pre-deployment checks
npm run pre-deploy

# Production migration
NODE_ENV=production npm run db:migrate

# Production seeding (initial data only)
NODE_ENV=production npm run db:seed
```

## 📝 Troubleshooting

### Common Issues

**Migration Fails**
```bash
# Check database connection
npm run db:health

# Reset and retry (development only)
npm run db:reset
npm run db:migrate
```

**Seeding Fails**
```bash
# Check for existing data conflicts
npm run db:stats

# Clear and reseed (development only)
npm run db:reset
npm run db:seed
```

**Backup/Restore Issues**
```bash
# Verify backup file
npx tsx lib/database/migrations.ts --restore backup_file.json --dry-run

# Check backup integrity
ls -la backups/
```

### Getting Help

1. Check the logs for detailed error messages
2. Verify environment variables are set correctly
3. Ensure database is accessible and has proper permissions
4. Check Prisma schema for any conflicts
5. Review the migration configuration settings

## 🔄 Migration Workflow

1. **Backup** (if enabled): Automatic backup before migration
2. **Schema Update**: Apply Prisma schema changes
3. **Custom Migrations**: Run custom SQL migrations
4. **Data Seeding**: Seed initial and test data
5. **Health Check**: Verify migration success
6. **Cleanup**: Remove old backups if configured

This system provides a robust, production-ready database management solution for CloneGPT with comprehensive tooling for all database operations.
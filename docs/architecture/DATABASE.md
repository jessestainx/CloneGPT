# 🗄️ Database Architecture - CloneGPT

## 📋 Overview

CloneGPT uses **PostgreSQL** with **Prisma ORM** for robust, scalable data management. The database supports the complete application lifecycle from user management to AI analysis and deployment automation.

## 🏗️ Database Stack

- **Database**: PostgreSQL 14+
- **ORM**: Prisma Client
- **Migrations**: Prisma Migrate
- **Admin Interface**: Prisma Studio
- **Backup System**: Custom JSON-based backup/restore

## 📊 Schema Overview

### Core Entities

#### Users & Authentication
- `users` - User accounts and profiles
- `accounts` - OAuth provider accounts
- `sessions` - Active user sessions
- `verification_tokens` - Email verification tokens

#### Projects & Analysis
- `projects` - User projects and clones
- `analyses` - AI-powered app analysis results
- `code_generations` - Generated code artifacts
- `deployments` - Deployment history and status

#### Business & Subscriptions
- `subscriptions` - User subscription plans
- `refunds` - Payment refund records
- `feedback` - User feedback and ratings

#### System & Monitoring
- `integrations` - External service integrations
- `feature_flags` - Feature toggle system
- `audit_logs` - User action audit trail
- `error_logs` - System error tracking
- `system_metrics` - Performance metrics
- `webhook_events` - External webhook processing

#### Infrastructure
- `api_keys` - API key management
- `rate_limits` - Rate limiting data
- `cache` - Application cache layer

## 🔧 Migration System

### Available Commands

```bash
# Quick Setup
npm run db:setup          # Complete database setup

# Migrations
npm run db:migrate        # Run pending migrations
npm run db:reset          # Reset and rebuild database
npm run db:generate       # Generate Prisma client

# Data Management
npm run db:seed           # Seed initial data
npm run db:backup         # Create backup
npm run db:restore        # Restore from backup

# Development
npm run db:studio         # Open Prisma Studio
npm run health            # Database health check
```

### Migration CLI

The migration system includes a powerful CLI interface:

```bash
# Direct CLI usage
npx tsx lib/database/migrations.ts --help

# Available operations
npx tsx lib/database/migrations.ts --migrate
npx tsx lib/database/migrations.ts --seed-initial
npx tsx lib/database/migrations.ts --seed-test
npx tsx lib/database/migrations.ts --backup --compress
npx tsx lib/database/migrations.ts --restore backup_file.json
npx tsx lib/database/migrations.ts --health
npx tsx lib/database/migrations.ts --stats
```

## 📈 Data Seeding

### Initial System Data
- Integration configurations (OpenAI, Stripe, GitHub, Vercel, Resend)
- Feature flags with rollout percentages
- System configuration defaults

### Test/Demo Data (Development Only)
- Demo user accounts with different roles
- Sample project analyses with realistic scores
- Test subscription data
- Mock deployment records

## 💾 Backup & Recovery

### Automated Backup System
- **Format**: JSON with metadata
- **Compression**: Optional gzip compression
- **Retention**: Configurable backup count
- **Scheduling**: Can be automated via cron

### Backup Features
- Complete database export
- Incremental restore capability
- Data integrity validation
- Cross-environment compatibility

### Example Backup Workflow
```bash
# Create compressed backup
npm run db:backup -- --compress

# List available backups
npx tsx lib/database/migrations.ts --list-backups

# Restore specific backup
npm run db:restore backup_2024-01-15_14-30-00.json.gz

# Clean old backups (keep last 10)
npx tsx lib/database/migrations.ts --clean 10
```

## 🔍 Monitoring & Health

### Health Checks
- Database connectivity testing
- Query performance monitoring
- Table accessibility validation
- Connection pool status

### Performance Metrics
- Query execution times
- Connection pool utilization
- Table row counts
- Index usage statistics

### Health Check Example
```bash
# Basic health check
npm run health

# Detailed statistics
npx tsx lib/database/migrations.ts --stats
```

## 🛡️ Security Features

### Data Protection
- Encrypted sensitive fields (credentials, tokens)
- Audit logging for all user actions
- Rate limiting with database persistence
- Session management with secure tokens

### Access Control
- Role-based permissions (user, admin, moderator)
- API key management with scoped permissions
- User banning and account suspension
- IP-based rate limiting

## 🚀 Performance Optimization

### Indexing Strategy
- Primary keys on all tables
- Foreign key indexes for relationships
- Composite indexes for common queries
- Partial indexes for filtered queries

### Connection Management
- Singleton Prisma client pattern
- Connection pooling configuration
- Automatic connection retry logic
- Graceful connection cleanup

### Caching Layer
- Built-in cache table for application data
- TTL-based cache expiration
- Tag-based cache invalidation
- Redis integration (optional)

## 📝 Development Guidelines

### Schema Changes
1. Create migration with descriptive name
2. Test migration on development data
3. Backup production before applying
4. Monitor performance after deployment

### Data Access Patterns
- Use Prisma Client for all database operations
- Implement proper error handling
- Use transactions for multi-table operations
- Follow the repository pattern for complex queries

### Testing
- Use test database for integration tests
- Seed test data before test runs
- Clean up test data after tests
- Mock external integrations in tests

## 🔄 Environment Configuration

### Development
```env
DATABASE_URL="postgresql://user:password@localhost:5432/clonegpt_dev"
SHADOW_DATABASE_URL="postgresql://user:password@localhost:5432/clonegpt_shadow"
```

### Production
```env
DATABASE_URL="postgresql://user:password@prod-host:5432/clonegpt"
# Shadow database not needed in production
```

### Docker
```env
DATABASE_URL="postgresql://postgres:password@db:5432/clonegpt"
```

## 📚 Additional Resources

- [Prisma Documentation](https://www.prisma.io/docs/)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)
- [Database Migration Best Practices](../contributing/CONTRIBUTING.md#database-changes)
- [Performance Tuning Guide](../setup/PERFORMANCE.md)

---

**Database ready for production scaling! 🚀**
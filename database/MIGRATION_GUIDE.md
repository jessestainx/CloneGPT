# 🗄️ Database Migration Guide - CloneGPT

## 🚀 Quick Start

```bash
# Complete setup (first time)
npm run db:setup

# Daily development
npm run dev
```

## 📋 Available Commands

### Setup & Development
```bash
npm run db:setup          # Complete database setup
npm run db:generate       # Generate Prisma client
npm run db:push           # Push schema to database
npm run db:studio         # Open Prisma Studio
```

### Migrations
```bash
npm run db:migrate        # Run pending migrations
npm run db:reset          # Reset database completely
npm run db:deploy         # Deploy migrations (production)
```

### Data Management
```bash
npm run db:seed           # Seed initial system data
npm run db:backup         # Create database backup
npm run db:restore        # Restore from backup
```

### Monitoring
```bash
npm run health            # Check system health
npm run monitor           # Start monitoring
```

## 🔧 Advanced CLI Usage

### Direct Migration CLI
```bash
# Show help
npx tsx lib/database/migrations.ts --help

# Run migrations
npx tsx lib/database/migrations.ts --migrate

# Seed data
npx tsx lib/database/migrations.ts --seed-initial
npx tsx lib/database/migrations.ts --seed-test

# Backup operations
npx tsx lib/database/migrations.ts --backup --compress
npx tsx lib/database/migrations.ts --restore backup_file.json

# Health checks
npx tsx lib/database/migrations.ts --health
npx tsx lib/database/migrations.ts --stats

# Maintenance
npx tsx lib/database/migrations.ts --clear --force
npx tsx lib/database/migrations.ts --clean 10
```

## 📊 Database Schema

### Core Tables
- **users** - User accounts and authentication
- **projects** - User projects and clones
- **analyses** - AI analysis results
- **subscriptions** - Payment and billing
- **deployments** - Deployment history

### System Tables
- **integrations** - External service configs
- **feature_flags** - Feature toggles
- **audit_logs** - User action tracking
- **error_logs** - System error tracking
- **system_metrics** - Performance data

## 🛡️ Best Practices

### Development
1. Always backup before major changes
2. Test migrations on development data first
3. Use descriptive migration names
4. Review schema changes in PRs

### Production
1. Create backup before deployment
2. Run migrations during maintenance windows
3. Monitor performance after changes
4. Keep backup retention policy

### Troubleshooting
```bash
# Check connection
npm run health

# View logs
npx tsx lib/database/migrations.ts --stats

# Reset development database
npm run db:reset

# Restore from backup
npx tsx lib/database/migrations.ts --restore latest_backup.json
```

## 🔄 Environment Setup

### Development
```env
DATABASE_URL="postgresql://user:password@localhost:5432/clonegpt_dev"
SHADOW_DATABASE_URL="postgresql://user:password@localhost:5432/clonegpt_shadow"
```

### Production
```env
DATABASE_URL="postgresql://user:password@prod-host:5432/clonegpt"
```

## 📈 Monitoring

### Health Metrics
- Database connectivity
- Query performance
- Connection pool status
- Table statistics

### Performance Tracking
- Query execution times
- Index usage
- Connection counts
- Error rates

---

**Database migration system ready! 🚀**
# 🗄️ Database Setup for Development

## 🐳 Option 1: Docker (Recommended)

### Start PostgreSQL and Redis
```bash
cd database
docker-compose up -d
```

### Check if services are running
```bash
docker ps
```

You should see:
- `clonegpt-postgres` on port 5432
- `clonegpt-redis` on port 6379

## 🖥️ Option 2: Local Installation

### PostgreSQL
1. Download from: https://www.postgresql.org/download/
2. Install with default settings
3. Create database: `createdb clonegpt`
4. Create user: `createuser -P postgres`

### Redis
1. Download from: https://redis.io/download
2. Install and start service
3. Test: `redis-cli ping` (should return PONG)

## 🔧 Environment Setup

1. Copy `env.example` to `.env.local`
2. Update database URLs:
   ```
   DATABASE_URL="postgresql://postgres:password@localhost:5432/clonegpt"
   SHADOW_DATABASE_URL="postgresql://postgres:password@localhost:5432/clonegpt_shadow"
   ```

## 🚀 Database Operations

### Generate Prisma Client
```bash
npm run db:generate
```

### Push Schema to Database
```bash
npm run db:push
```

### Run Migrations
```bash
npm run db:migrate
```

### Seed Database
```bash
npm run db:seed
```

### Open Prisma Studio
```bash
npm run db:studio
```

## 📊 Verify Setup

1. Check database connection:
   ```bash
   npm run db:studio
   ```

2. Verify tables exist:
   - users
   - analyses
   - code_generations
   - subscriptions
   - feedback

## 🆘 Troubleshooting

### Connection Issues
- Verify PostgreSQL is running: `pg_isready -h localhost -p 5432`
- Check credentials in `.env.local`
- Ensure database exists: `psql -U postgres -l`

### Prisma Issues
- Clear cache: `rm -rf node_modules/.prisma`
- Regenerate client: `npm run db:generate`
- Reset database: `npm run db:push --force-reset`

## 🎯 Next Steps

After database setup:
1. Start development server: `npm run dev`
2. Test API endpoints
3. Verify data persistence
4. Test user authentication

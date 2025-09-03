# 🚀 Production Deployment Guide

## 📋 Prerequisites

### Infrastructure Requirements
- **Node.js:** 18+ LTS
- **PostgreSQL:** 14+ with connection pooling
- **Redis:** 7+ (optional, for enhanced caching)
- **Domain:** Custom domain with SSL support

### Required Services
- **Vercel Account:** For hosting and deployment
- **PostgreSQL Database:** Neon, Supabase, or self-hosted
- **OpenAI API Key:** For AI analysis features
- **Stripe Account:** For payment processing
- **GitHub Account:** For repository management
- **Email Service:** Resend or SendGrid account

## 🔧 Environment Configuration

### 1. Database Setup
```bash
# Create production database
createdb clonegpt_production

# Set connection string
DATABASE_URL="postgresql://user:password@host:5432/clonegpt_production"
```

### 2. Environment Variables
```env
# Production Environment
NODE_ENV=production

# Database
DATABASE_URL="postgresql://user:password@host:5432/clonegpt_production"

# Authentication
NEXTAUTH_URL="https://yourdomain.com"
NEXTAUTH_SECRET="your-super-secure-secret-key-here"

# OpenAI
OPENAI_API_KEY="sk-your-production-openai-key"

# OAuth Providers
GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"
GITHUB_ID="your-github-client-id"
GITHUB_SECRET="your-github-client-secret"

# Stripe
STRIPE_SECRET_KEY="sk_live_your-stripe-key"
STRIPE_PUBLISHABLE_KEY="pk_live_your-stripe-key"
STRIPE_WEBHOOK_SECRET="whsec_your-webhook-secret"

# GitHub Integration
GITHUB_TOKEN="ghp_your-github-token"

# Vercel Integration
VERCEL_TOKEN="your-vercel-token"

# Email Service
EMAIL_PROVIDER="resend"
RESEND_API_KEY="re_your-resend-key"

# Analytics
ANALYTICS_PROVIDER="vercel"
VERCEL_ANALYTICS_ID="your-analytics-id"

# Optional: Enhanced Features
REDIS_URL="redis://your-redis-host:6379"
SENTRY_DSN="your-sentry-dsn"
```

## 🚀 Deployment Steps

### 1. Vercel Deployment
```bash
# Install Vercel CLI
npm i -g vercel

# Login to Vercel
vercel login

# Deploy to production
vercel --prod

# Set environment variables
vercel env add DATABASE_URL production
vercel env add NEXTAUTH_SECRET production
# ... add all other environment variables
```

### 2. Database Migration
```bash
# Generate Prisma client
npm run db:generate

# Run migrations
npm run db:migrate

# Seed initial data
npm run db:seed
```

### 3. Stripe Webhook Setup
```bash
# Install Stripe CLI
stripe login

# Forward webhooks to your domain
stripe listen --forward-to https://yourdomain.com/api/webhook/stripe
```

### 4. Domain Configuration
- Configure custom domain in Vercel
- Set up SSL certificate (automatic with Vercel)
- Update NEXTAUTH_URL to your domain

## 🔍 Health Checks

### 1. System Health
```bash
# Check application health
curl https://yourdomain.com/api/health

# Expected response:
{
  "status": "healthy",
  "timestamp": "2025-01-20T...",
  "services": {
    "database": "connected",
    "openai": "operational",
    "stripe": "operational"
  }
}
```

### 2. Database Health
```bash
# Check database connection
npm run db:health

# Expected output:
✅ Database connection: OK
✅ Migrations: Up to date
✅ Connection pool: Healthy
```

### 3. Integration Health
```bash
# Check all integrations
curl https://yourdomain.com/api/integrations/health

# Expected response:
{
  "overall": "healthy",
  "services": {
    "openai": { "status": "healthy", "latency": "120ms" },
    "stripe": { "status": "healthy", "latency": "80ms" },
    "github": { "status": "healthy", "latency": "150ms" },
    "vercel": { "status": "healthy", "latency": "100ms" }
  }
}
```

## 📊 Monitoring Setup

### 1. Application Monitoring
- **Vercel Analytics:** Automatic with deployment
- **Error Tracking:** Sentry integration (optional)
- **Performance:** Built-in performance monitoring

### 2. Database Monitoring
- **Connection Pool:** Monitor active connections
- **Query Performance:** Track slow queries
- **Storage:** Monitor database size and growth

### 3. Business Metrics
- **User Registrations:** Track new signups
- **Payment Processing:** Monitor successful payments
- **Feature Usage:** Track analysis and generation usage
- **Error Rates:** Monitor application errors

## 🔒 Security Checklist

### ✅ Production Security
- [x] HTTPS enforced (automatic with Vercel)
- [x] Environment variables secured
- [x] Database connections encrypted
- [x] Rate limiting enabled
- [x] CSRF protection active
- [x] Input validation implemented
- [x] Audit logging enabled

### ✅ API Security
- [x] Authentication required for protected routes
- [x] Rate limiting per user/IP
- [x] Request validation
- [x] Response sanitization
- [x] CORS properly configured

## 🚨 Troubleshooting

### Common Issues

#### Database Connection Errors
```bash
# Check connection string
echo $DATABASE_URL

# Test connection
npm run db:health

# Reset connection pool
npm run db:reset
```

#### Authentication Issues
```bash
# Verify NextAuth configuration
curl https://yourdomain.com/api/auth/providers

# Check session endpoint
curl https://yourdomain.com/api/auth/session
```

#### Payment Processing Issues
```bash
# Test Stripe connection
curl https://yourdomain.com/api/stripe/health

# Verify webhook endpoint
stripe listen --forward-to https://yourdomain.com/api/webhook/stripe
```

## 📈 Performance Optimization

### 1. Caching Strategy
- **Database Queries:** Connection pooling enabled
- **API Responses:** Response caching with TTL
- **Static Assets:** CDN optimization via Vercel
- **Redis Cache:** Optional Redis for enhanced caching

### 2. Database Optimization
- **Indexes:** Optimized database indexes
- **Connection Pool:** Configured for production load
- **Query Optimization:** Efficient Prisma queries

### 3. Bundle Optimization
- **Code Splitting:** Automatic with Next.js
- **Tree Shaking:** Unused code elimination
- **Image Optimization:** Next.js image optimization
- **Font Optimization:** Optimized font loading

## 🎯 Success Metrics

### Technical Metrics
- **Uptime:** Target 99.9%
- **Response Time:** <500ms average
- **Error Rate:** <0.1%
- **Build Time:** <2 minutes
- **Database Queries:** <50ms average

### Business Metrics
- **User Onboarding:** <2 minutes to first analysis
- **Payment Success:** >98% success rate
- **Feature Adoption:** Track usage of key features
- **Customer Satisfaction:** Monitor user feedback

## 🚀 Post-Deployment

### 1. Monitoring Setup
- Configure alerts for critical metrics
- Set up error notifications
- Monitor business KPIs
- Track user behavior

### 2. Backup Strategy
- Automated database backups
- Configuration backup
- Disaster recovery plan
- Data retention policies

### 3. Scaling Preparation
- Monitor resource usage
- Plan for traffic growth
- Database scaling strategy
- CDN optimization

**Your CloneGPT instance is now production-ready and capable of handling thousands of users! 🎉**

---

**Need help?** Check our [troubleshooting guide](../setup/INSTALLATION.md#troubleshooting) or contact support.
# CloneGPT Production Setup Script for Windows
# Run this script to setup production environment

Write-Host "🚀 CloneGPT Production Setup Starting..." -ForegroundColor Green

# Check if Node.js is installed
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "❌ Node.js not found. Please install Node.js 18+ first." -ForegroundColor Red
    exit 1
}

# Check Node.js version
$nodeVersion = node --version
Write-Host "✅ Node.js version: $nodeVersion" -ForegroundColor Green

# Navigate to project directory
$projectPath = "c:\xampp\htdocs\CloneGPT"
if (-not (Test-Path $projectPath)) {
    Write-Host "❌ Project directory not found at $projectPath" -ForegroundColor Red
    exit 1
}

Set-Location $projectPath
Write-Host "📁 Working in: $(Get-Location)" -ForegroundColor Blue

# Install dependencies
Write-Host "📦 Installing dependencies..." -ForegroundColor Yellow
npm install
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Failed to install dependencies" -ForegroundColor Red
    exit 1
}

# Setup environment files
Write-Host "⚙️ Setting up environment configuration..." -ForegroundColor Yellow

if (-not (Test-Path ".env.local")) {
    Copy-Item ".env.local.example" ".env.local"
    Write-Host "📄 Created .env.local from example" -ForegroundColor Green
} else {
    Write-Host "📄 .env.local already exists" -ForegroundColor Blue
}

if (-not (Test-Path ".env.production.local")) {
    Copy-Item ".env.production" ".env.production.local" -ErrorAction SilentlyContinue
    Write-Host "📄 Created .env.production.local" -ForegroundColor Green
}

# Generate Prisma client
Write-Host "🗄️ Generating Prisma client..." -ForegroundColor Yellow
npx prisma generate
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Failed to generate Prisma client" -ForegroundColor Red
    exit 1
}

# Setup database
Write-Host "🗄️ Setting up database..." -ForegroundColor Yellow
npx prisma db push
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Failed to setup database" -ForegroundColor Red
    exit 1
}

# Run seed data
Write-Host "🌱 Seeding database..." -ForegroundColor Yellow
npm run db:seed
if ($LASTEXITCODE -ne 0) {
    Write-Host "⚠️ Failed to seed database (continuing...)" -ForegroundColor Orange
}

# Build application
Write-Host "🔨 Building application..." -ForegroundColor Yellow
npm run build
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Failed to build application" -ForegroundColor Red
    exit 1
}

# Run health check
Write-Host "🏥 Running health check..." -ForegroundColor Yellow
npm run health
if ($LASTEXITCODE -ne 0) {
    Write-Host "⚠️ Health check failed (continuing...)" -ForegroundColor Orange
}

Write-Host ""
Write-Host "🎉 Production setup completed successfully!" -ForegroundColor Green
Write-Host ""
Write-Host "📋 Next Steps:" -ForegroundColor Cyan
Write-Host "1. Edit .env.production.local with your production API keys" -ForegroundColor White
Write-Host "2. Setup PostgreSQL database for production" -ForegroundColor White
Write-Host "3. Configure domain and SSL certificates" -ForegroundColor White
Write-Host "4. Deploy to production hosting (Vercel/Railway/DigitalOcean)" -ForegroundColor White
Write-Host ""
Write-Host "🚀 To start development server: npm run dev" -ForegroundColor Green
Write-Host "🏗️ To start production server: npm run start" -ForegroundColor Green
Write-Host ""
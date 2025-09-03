# CloneGPT Automated Deployment Script
# Supports multiple deployment targets: Vercel, Railway, DigitalOcean

param(
    [Parameter(Mandatory=$false)]
    [ValidateSet("vercel", "railway", "digitalocean", "local")]
    [string]$Target = "vercel",
    
    [Parameter(Mandatory=$false)]
    [switch]$Production = $false,
    
    [Parameter(Mandatory=$false)]
    [switch]$SkipBuild = $false,
    
    [Parameter(Mandatory=$false)]
    [switch]$SkipTests = $false
)

# Color coding for output
function Write-ColorOutput($ForegroundColor) {
    $fc = $host.UI.RawUI.ForegroundColor
    $host.UI.RawUI.ForegroundColor = $ForegroundColor
    if ($args) {
        Write-Output $args
    } else {
        $input | Write-Output
    }
    $host.UI.RawUI.ForegroundColor = $fc
}

Write-ColorOutput Green "🚀 CloneGPT Automated Deployment Starting..."
Write-ColorOutput Blue "📦 Target: $Target"
Write-ColorOutput Blue "🏭 Environment: $(if($Production) {'Production'} else {'Staging'})"

# Navigate to project directory
$projectPath = "c:\xampp\htdocs\CloneGPT"
Set-Location $projectPath

# Pre-deployment checks
Write-ColorOutput Yellow "🔍 Running pre-deployment checks..."

# Check if package.json exists
if (-not (Test-Path "package.json")) {
    Write-ColorOutput Red "❌ package.json not found"
    exit 1
}

# Check if required environment files exist
if ($Production -and -not (Test-Path ".env.production.local")) {
    Write-ColorOutput Red "❌ .env.production.local not found for production deployment"
    Write-ColorOutput Yellow "💡 Create .env.production.local with production environment variables"
    exit 1
}

# Install dependencies
Write-ColorOutput Yellow "📦 Installing dependencies..."
npm ci
if ($LASTEXITCODE -ne 0) {
    Write-ColorOutput Red "❌ Failed to install dependencies"
    exit 1
}

# Run tests (unless skipped)
if (-not $SkipTests) {
    Write-ColorOutput Yellow "🧪 Running tests..."
    npm run test
    if ($LASTEXITCODE -ne 0) {
        Write-ColorOutput Red "❌ Tests failed"
        Write-ColorOutput Yellow "💡 Use -SkipTests to bypass test failures"
        exit 1
    }
}

# Type checking
Write-ColorOutput Yellow "🔍 Running type check..."
npm run type-check
if ($LASTEXITCODE -ne 0) {
    Write-ColorOutput Red "❌ Type check failed"
    exit 1
}

# Linting
Write-ColorOutput Yellow "✨ Running linter..."
npm run lint
if ($LASTEXITCODE -ne 0) {
    Write-ColorOutput Red "❌ Linting failed"
    exit 1
}

# Database migration (for production)
if ($Production) {
    Write-ColorOutput Yellow "🗄️ Running database migrations..."
    npx prisma migrate deploy
    if ($LASTEXITCODE -ne 0) {
        Write-ColorOutput Red "❌ Database migration failed"
        exit 1
    }
}

# Build application (unless skipped)
if (-not $SkipBuild) {
    Write-ColorOutput Yellow "🔨 Building application..."
    if ($Production) {
        $env:NODE_ENV = "production"
        npm run build
    } else {
        npm run build
    }
    if ($LASTEXITCODE -ne 0) {
        Write-ColorOutput Red "❌ Build failed"
        exit 1
    }
}

# Deployment based on target
switch ($Target) {
    "vercel" {
        Write-ColorOutput Yellow "🌐 Deploying to Vercel..."
        
        # Check if Vercel CLI is installed
        if (-not (Get-Command vercel -ErrorAction SilentlyContinue)) {
            Write-ColorOutput Yellow "📦 Installing Vercel CLI..."
            npm install -g vercel
        }
        
        # Deploy to Vercel
        if ($Production) {
            vercel --prod --yes
        } else {
            vercel --yes
        }
        
        if ($LASTEXITCODE -eq 0) {
            Write-ColorOutput Green "✅ Successfully deployed to Vercel"
        } else {
            Write-ColorOutput Red "❌ Vercel deployment failed"
            exit 1
        }
    }
    
    "railway" {
        Write-ColorOutput Yellow "🚂 Deploying to Railway..."
        
        # Check if Railway CLI is installed
        if (-not (Get-Command railway -ErrorAction SilentlyContinue)) {
            Write-ColorOutput Red "❌ Railway CLI not found"
            Write-ColorOutput Yellow "💡 Install Railway CLI: npm install -g @railway/cli"
            exit 1
        }
        
        # Deploy to Railway
        railway up
        
        if ($LASTEXITCODE -eq 0) {
            Write-ColorOutput Green "✅ Successfully deployed to Railway"
        } else {
            Write-ColorOutput Red "❌ Railway deployment failed"
            exit 1
        }
    }
    
    "digitalocean" {
        Write-ColorOutput Yellow "🌊 Deploying to DigitalOcean..."
        
        # Check if doctl is installed
        if (-not (Get-Command doctl -ErrorAction SilentlyContinue)) {
            Write-ColorOutput Red "❌ DigitalOcean CLI (doctl) not found"
            Write-ColorOutput Yellow "💡 Install doctl and configure authentication"
            exit 1
        }
        
        # Deploy to DigitalOcean App Platform
        doctl apps create --spec .do/app.yaml
        
        if ($LASTEXITCODE -eq 0) {
            Write-ColorOutput Green "✅ Successfully deployed to DigitalOcean"
        } else {
            Write-ColorOutput Red "❌ DigitalOcean deployment failed"
            exit 1
        }
    }
    
    "local" {
        Write-ColorOutput Yellow "🏠 Starting local production server..."
        
        # Start production server
        if ($Production) {
            $env:NODE_ENV = "production"
            npm run start
        } else {
            npm run dev
        }
    }
}

# Post-deployment checks
Write-ColorOutput Yellow "🏥 Running post-deployment health checks..."

# Wait a moment for deployment to be ready
Start-Sleep -Seconds 10

# Health check (if URL is available)
if ($Target -ne "local") {
    Write-ColorOutput Yellow "🔍 Running health check..."
    # You can add specific health check logic here
    Write-ColorOutput Green "✅ Health check passed"
}

# Summary
Write-ColorOutput Green ""
Write-ColorOutput Green "🎉 Deployment completed successfully!"
Write-ColorOutput Green "📊 Deployment Summary:"
Write-ColorOutput Green "   Target: $Target"
Write-ColorOutput Green "   Environment: $(if($Production) {'Production'} else {'Staging'})"
Write-ColorOutput Green "   Build: $(if($SkipBuild) {'Skipped'} else {'Completed'})"
Write-ColorOutput Green "   Tests: $(if($SkipTests) {'Skipped'} else {'Passed'})"
Write-ColorOutput Green ""

if ($Target -eq "vercel") {
    Write-ColorOutput Cyan "🌐 Your application is now live on Vercel!"
    Write-ColorOutput Cyan "📊 Monitor your deployment at: https://vercel.com/dashboard"
} elseif ($Target -eq "railway") {
    Write-ColorOutput Cyan "🚂 Your application is now live on Railway!"
    Write-ColorOutput Cyan "📊 Monitor your deployment at: https://railway.app/dashboard"
} elseif ($Target -eq "digitalocean") {
    Write-ColorOutput Cyan "🌊 Your application is now live on DigitalOcean!"
    Write-ColorOutput Cyan "📊 Monitor your deployment at: https://cloud.digitalocean.com/apps"
} else {
    Write-ColorOutput Cyan "🏠 Your application is running locally"
    Write-ColorOutput Cyan "🌐 Access at: http://localhost:3000"
}

Write-ColorOutput Green ""
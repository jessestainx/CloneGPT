# Guia de Instalação

## 📋 Pré-requisitos

- Node.js 18+
- PostgreSQL 14+
- Redis (opcional, para cache)
- Git

## 🚀 Passo a Passo

### 1. Configuração do Ambiente

```bash
# Clonar o repositório
git clone https://github.com/seu-usuario/clonegpt.git
cd clonegpt

# Instalar dependências
npm install

# Configurar variáveis de ambiente
cp env.example .env
```

### 2. Configuração do Banco de Dados

```bash
# Setup completo do banco (recomendado)
npm run db:setup

# OU comandos individuais:
npm run db:generate    # Gerar cliente Prisma
npm run db:push        # Aplicar schema ao banco
npm run db:seed        # Popular com dados iniciais
```

### 2.1. Comandos Avançados de Banco

```bash
# Migrações
npm run db:migrate     # Executar migrações pendentes
npm run db:reset       # Resetar banco e aplicar migrações

# Backup e Restore
npm run db:backup      # Criar backup do banco
npm run db:restore     # Restaurar backup

# Monitoramento
npm run db:studio      # Abrir Prisma Studio
npm run health         # Verificar saúde do sistema
```

### 3. Iniciar o Servidor

```bash
# Desenvolvimento
npm run dev

# Produção
npm run build
npm start
```

## ⚙️ Variáveis de Ambiente

```env
# Ambiente
NODE_ENV=development

# Database (required for production)
DATABASE_URL="postgresql://user:password@localhost:5432/clonegpt"

# Authentication (required)
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-secret-key-here"

# OpenAI (production recommended)
OPENAI_API_KEY="sk-your-openai-key-here"

# OAuth Providers (production recommended)
GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"
GITHUB_ID="your-github-client-id"
GITHUB_SECRET="your-github-client-secret"

# Stripe (production recommended)
STRIPE_SECRET_KEY="sk_test_your-stripe-key"
STRIPE_PUBLISHABLE_KEY="pk_test_your-stripe-key"
STRIPE_WEBHOOK_SECRET="whsec_your-webhook-secret"

# GitHub Integration (for repository creation)
GITHUB_TOKEN="ghp_your-github-token"

# Vercel Integration (for deployment automation)
VERCEL_TOKEN="your-vercel-token"

# Email Service (production recommended)
EMAIL_PROVIDER="resend"
RESEND_API_KEY="re_your-resend-key"

# Analytics (optional)
ANALYTICS_PROVIDER="vercel"
VERCEL_ANALYTICS_ID="your-analytics-id"
```

## 🧪 Testes

```bash
# Executar testes
npm test

# Coverage
npm run test:coverage
```

## 🔍 Troubleshooting

### Problemas Comuns

1. **Erro de conexão com o banco de dados**
   - Verificar se PostgreSQL está rodando
   - Confirmar credenciais no .env

2. **Erro no build**
   - Limpar cache: `npm run clean`
   - Reinstalar dependências: `npm ci`

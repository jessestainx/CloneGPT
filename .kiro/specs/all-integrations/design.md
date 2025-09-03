# Design Document - All Integrations

## Overview

Este documento descreve a arquitetura e design técnico para implementar todas as integrações necessárias no CloneGPT. O sistema será projetado com uma arquitetura modular, usando variáveis de ambiente para configuração e mocks para desenvolvimento, garantindo flexibilidade e facilidade de manutenção.

## Architecture

### High-Level Architecture

```mermaid
graph TB
    A[Next.js App] --> B[Integration Layer]
    B --> C[OpenAI Service]
    B --> D[Stripe Service]
    B --> E[GitHub Service]
    B --> F[Vercel Service]
    B --> G[Database Service]
    B --> H[Auth Service]
    B --> I[Email Service]
    B --> J[Analytics Service]
    B --> K[Storage Service]
    
    L[Environment Config] --> B
    M[Mock Services] --> B
    
    C --> N[OpenAI API]
    D --> O[Stripe API]
    E --> P[GitHub API]
    F --> Q[Vercel API]
    G --> R[PostgreSQL]
    H --> S[NextAuth Providers]
    I --> T[Email Provider]
    J --> U[Analytics Provider]
    K --> V[Cloud Storage]
```

### Integration Layer Pattern

Cada integração seguirá um padrão consistente:
- **Service Interface**: Define contratos para cada integração
- **Implementation**: Implementação real usando APIs externas
- **Mock Implementation**: Versão mock para desenvolvimento/testes
- **Factory**: Seleciona implementação baseada em variáveis de ambiente
- **Configuration**: Gerencia configurações via environment variables

## Components and Interfaces

### 1. Configuration Management

**File**: `lib/config/index.ts`

```typescript
interface IntegrationConfig {
  openai: {
    apiKey: string;
    model: string;
    maxTokens: number;
  };
  stripe: {
    publishableKey: string;
    secretKey: string;
    webhookSecret: string;
  };
  github: {
    clientId: string;
    clientSecret: string;
    token?: string;
  };
  vercel: {
    token: string;
    teamId?: string;
  };
  database: {
    url: string;
    directUrl?: string;
  };
  auth: {
    secret: string;
    providers: AuthProvider[];
  };
  email: {
    provider: 'resend' | 'sendgrid' | 'mock';
    apiKey: string;
    from: string;
  };
  analytics: {
    provider: 'vercel' | 'google' | 'mock';
    trackingId?: string;
  };
  storage: {
    provider: 'vercel' | 'aws' | 'local';
    bucket?: string;
    region?: string;
  };
}
```

### 2. OpenAI Integration

**Files**: 
- `lib/integrations/openai/service.ts`
- `lib/integrations/openai/mock.ts`
- `lib/integrations/openai/factory.ts`

**Interface**:
```typescript
interface OpenAIService {
  analyzeApp(url: string, screenshots: string[]): Promise<AppAnalysis>;
  generateCode(prompt: string, framework: string): Promise<GeneratedCode>;
  generateBusinessPlan(analysis: AppAnalysis): Promise<BusinessPlan>;
}
```

### 3. Stripe Integration

**Files**:
- `lib/integrations/stripe/service.ts`
- `lib/integrations/stripe/mock.ts`
- `lib/integrations/stripe/webhooks.ts`

**Interface**:
```typescript
interface StripeService {
  createCheckoutSession(priceId: string, userId: string): Promise<CheckoutSession>;
  createCustomer(user: User): Promise<Customer>;
  handleWebhook(payload: string, signature: string): Promise<void>;
  getSubscription(customerId: string): Promise<Subscription>;
}
```

### 4. GitHub Integration

**Files**:
- `lib/integrations/github/service.ts`
- `lib/integrations/github/mock.ts`
- `lib/integrations/github/oauth.ts`

**Interface**:
```typescript
interface GitHubService {
  createRepository(name: string, code: GeneratedCode): Promise<Repository>;
  commitCode(repoId: string, files: FileStructure): Promise<Commit>;
  getAuthUrl(state: string): string;
  exchangeCodeForToken(code: string): Promise<string>;
}
```

### 5. Vercel Integration

**Files**:
- `lib/integrations/vercel/service.ts`
- `lib/integrations/vercel/mock.ts`

**Interface**:
```typescript
interface VercelService {
  deployProject(repoUrl: string, config: DeployConfig): Promise<Deployment>;
  getDeploymentStatus(deploymentId: string): Promise<DeploymentStatus>;
  getDeploymentLogs(deploymentId: string): Promise<string[]>;
}
```

### 6. Database Integration

**Files**:
- `lib/database/client.ts`
- `lib/database/migrations.ts`
- `prisma/schema.prisma`

**Enhanced Schema**:
```prisma
model User {
  id            String    @id @default(cuid())
  email         String    @unique
  name          String?
  image         String?
  stripeCustomerId String?
  githubToken   String?
  subscription  Subscription?
  projects      Project[]
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
}

model Project {
  id           String    @id @default(cuid())
  name         String
  description  String?
  analysis     Json?
  code         Json?
  githubRepo   String?
  vercelUrl    String?
  status       ProjectStatus
  userId       String
  user         User      @relation(fields: [userId], references: [id])
  deployments  Deployment[]
  createdAt    DateTime  @default(now())
  updatedAt    DateTime  @updatedAt
}

model Subscription {
  id               String    @id @default(cuid())
  userId           String    @unique
  user             User      @relation(fields: [userId], references: [id])
  stripeSubscriptionId String @unique
  status           SubscriptionStatus
  currentPeriodEnd DateTime
  createdAt        DateTime  @default(now())
  updatedAt        DateTime  @updatedAt
}

model Deployment {
  id           String    @id @default(cuid())
  projectId    String
  project      Project   @relation(fields: [projectId], references: [id])
  vercelId     String?
  url          String?
  status       DeploymentStatus
  logs         String?
  createdAt    DateTime  @default(now())
  updatedAt    DateTime  @updatedAt
}
```

### 7. Authentication Integration

**Files**:
- `lib/auth/config.ts`
- `lib/auth/providers.ts`
- `app/api/auth/[...nextauth]/route.ts`

**Configuration**:
```typescript
const authConfig: NextAuthConfig = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
    GitHubProvider({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
    }),
    EmailProvider({
      server: process.env.EMAIL_SERVER,
      from: process.env.EMAIL_FROM,
    }),
  ],
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  callbacks: {
    jwt: async ({ token, account }) => {
      if (account?.provider === "github") {
        token.githubToken = account.access_token;
      }
      return token;
    },
  },
};
```

### 8. Email Service Integration

**Files**:
- `lib/integrations/email/service.ts`
- `lib/integrations/email/templates.ts`
- `lib/integrations/email/mock.ts`

**Interface**:
```typescript
interface EmailService {
  sendWelcomeEmail(user: User): Promise<void>;
  sendDeploymentNotification(user: User, deployment: Deployment): Promise<void>;
  sendErrorAlert(user: User, error: Error): Promise<void>;
  sendSubscriptionUpdate(user: User, subscription: Subscription): Promise<void>;
}
```

### 9. Analytics Integration

**Files**:
- `lib/integrations/analytics/service.ts`
- `lib/integrations/analytics/events.ts`
- `lib/integrations/analytics/mock.ts`

**Interface**:
```typescript
interface AnalyticsService {
  trackEvent(event: AnalyticsEvent): Promise<void>;
  trackPageView(page: string, userId?: string): Promise<void>;
  trackError(error: Error, context?: any): Promise<void>;
  trackConversion(type: ConversionType, value?: number): Promise<void>;
}
```

### 10. Storage Integration

**Files**:
- `lib/integrations/storage/service.ts`
- `lib/integrations/storage/local.ts`
- `lib/integrations/storage/cloud.ts`

**Interface**:
```typescript
interface StorageService {
  uploadFile(file: File, path: string): Promise<string>;
  downloadFile(path: string): Promise<Buffer>;
  deleteFile(path: string): Promise<void>;
  getSignedUrl(path: string, expiresIn?: number): Promise<string>;
}
```

## Data Models

### Core Types

```typescript
// Analysis Types
interface AppAnalysis {
  id: string;
  url: string;
  screenshots: string[];
  marketScore: number;
  technicalScore: number;
  businessScore: number;
  features: Feature[];
  techStack: TechStack;
  recommendations: string[];
  estimatedCost: number;
  timeToMarket: number;
}

// Code Generation Types
interface GeneratedCode {
  id: string;
  framework: string;
  files: FileStructure;
  dependencies: Dependency[];
  instructions: string[];
  deployConfig: DeployConfig;
}

// Deployment Types
interface DeployConfig {
  framework: string;
  buildCommand: string;
  outputDirectory: string;
  environmentVariables: Record<string, string>;
  domains?: string[];
}

// Integration Status Types
type IntegrationStatus = 'connected' | 'disconnected' | 'error' | 'mock';

interface IntegrationHealth {
  openai: IntegrationStatus;
  stripe: IntegrationStatus;
  github: IntegrationStatus;
  vercel: IntegrationStatus;
  database: IntegrationStatus;
  email: IntegrationStatus;
  analytics: IntegrationStatus;
  storage: IntegrationStatus;
}
```

## Error Handling

### Centralized Error Management

**File**: `lib/errors/handler.ts`

```typescript
class IntegrationError extends Error {
  constructor(
    public service: string,
    public operation: string,
    public originalError: Error,
    public retryable: boolean = false
  ) {
    super(`${service} ${operation} failed: ${originalError.message}`);
  }
}

interface ErrorHandler {
  handleError(error: IntegrationError): Promise<void>;
  shouldRetry(error: IntegrationError): boolean;
  getRetryDelay(attempt: number): number;
}
```

### Retry Logic

```typescript
async function withRetry<T>(
  operation: () => Promise<T>,
  maxAttempts: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (attempt === maxAttempts || !shouldRetry(error)) {
        throw error;
      }
      await delay(baseDelay * Math.pow(2, attempt - 1));
    }
  }
}
```

## Testing Strategy

### Unit Tests
- Cada service terá testes unitários completos
- Mocks serão testados para garantir compatibilidade com APIs reais
- Testes de configuração para validar environment variables

### Integration Tests
- Testes end-to-end para fluxos críticos
- Testes de webhook handling
- Testes de fallback para quando serviços estão indisponíveis

### Mock Strategy
- Mocks realistas que simulam comportamento das APIs
- Dados de teste consistentes
- Simulação de cenários de erro

## Security Considerations

### API Key Management
- Todas as chaves armazenadas como environment variables
- Validação de chaves na inicialização
- Rotação automática quando possível

### Webhook Security
- Verificação de assinaturas para todos os webhooks
- Rate limiting para endpoints públicos
- Logging de tentativas de acesso suspeitas

### Data Protection
- Criptografia de dados sensíveis
- Sanitização de logs
- Compliance com GDPR/LGPD

## Performance Optimization

### Caching Strategy
- Cache de respostas da OpenAI para análises similares
- Cache de metadados do GitHub
- Cache de status de deployment

### Connection Pooling
- Pool de conexões para PostgreSQL
- Reutilização de conexões HTTP
- Timeout apropriados para todas as APIs

### Rate Limiting
- Implementação de rate limiting para APIs externas
- Queue system para requests em batch
- Backoff exponencial para retry logic
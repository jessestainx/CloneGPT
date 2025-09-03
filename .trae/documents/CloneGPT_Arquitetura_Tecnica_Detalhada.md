# CloneGPT: Arquitetura Técnica Detalhada

## 1. Arquitetura Geral do Sistema

```mermaid
graph TD
    A[User Interface - React/Next.js] --> B[API Gateway - Express.js]
    B --> C[Authentication Service]
    B --> D[Web Scraping Service]
    B --> E[AI Analysis Service]
    B --> F[Code Generation Service]
    B --> G[Project Management Service]
    
    D --> H[Supabase Database]
    E --> I[OpenAI/Claude APIs]
    F --> I
    G --> H
    
    subgraph "Frontend Layer"
        A
    end
    
    subgraph "API Layer"
        B
        C
    end
    
    subgraph "Core Services"
        D
        E
        F
        G
    end
    
    subgraph "Data Layer"
        H
    end
    
    subgraph "External Services"
        I
    end
```

## 2. Descrição das Tecnologias

- **Frontend**: React@18 + Next.js@14 + TailwindCSS@3 + TypeScript
- **Backend**: Node.js + Express.js@4 + TypeScript
- **Database**: Supabase (PostgreSQL)
- **AI Services**: OpenAI GPT-4, Anthropic Claude
- **Web Scraping**: Puppeteer + Cheerio
- **Authentication**: Supabase Auth
- **File Storage**: Supabase Storage
- **Deployment**: Vercel (Frontend) + Railway (Backend)

## 3. Definições de Rotas

| Rota | Propósito |
|------|----------|
| / | Página inicial com hero section e navegação principal |
| /dashboard | Dashboard principal do usuário com projetos ativos |
| /analyze | Página de análise de aplicações web |
| /projects | Lista de projetos clonados e em andamento |
| /project/[id] | Detalhes específicos de um projeto |
| /generate | Página de geração de código |
| /settings | Configurações da conta e preferências |
| /pricing | Planos de assinatura e preços |
| /auth/login | Página de login |
| /auth/register | Página de registro |

## 4. Definições de API

### 4.1 Autenticação

**Login de usuário**
```
POST /api/auth/login
```

Request:
| Param Name | Param Type | isRequired | Description |
|------------|------------|------------|-------------|
| email | string | true | Email do usuário |
| password | string | true | Senha do usuário |

Response:
| Param Name | Param Type | Description |
|------------|------------|-------------|
| success | boolean | Status da operação |
| user | object | Dados do usuário |
| token | string | JWT token de autenticação |

### 4.2 Análise de Aplicações

**Analisar aplicação web**
```
POST /api/analyze
```

Request:
| Param Name | Param Type | isRequired | Description |
|------------|------------|------------|-------------|
| url | string | true | URL da aplicação a ser analisada |
| depth | number | false | Profundidade da análise (1-3) |
| options | object | false | Opções adicionais de análise |

Response:
| Param Name | Param Type | Description |
|------------|------------|-------------|
| analysisId | string | ID único da análise |
| features | array | Lista de features identificadas |
| technologies | array | Tecnologias detectadas |
| structure | object | Estrutura da aplicação |
| screenshots | array | Screenshots capturadas |

### 4.3 Geração de Código

**Gerar código baseado na análise**
```
POST /api/generate
```

Request:
| Param Name | Param Type | isRequired | Description |
|------------|------------|------------|-------------|
| analysisId | string | true | ID da análise base |
| framework | string | true | Framework desejado (react, vue, etc.) |
| customizations | object | false | Customizações específicas |

Response:
| Param Name | Param Type | Description |
|------------|------------|-------------|
| projectId | string | ID do projeto gerado |
| files | array | Arquivos de código gerados |
| structure | object | Estrutura do projeto |
| instructions | string | Instruções de instalação |

### 4.4 Gerenciamento de Projetos

**Listar projetos do usuário**
```
GET /api/projects
```

Response:
| Param Name | Param Type | Description |
|------------|------------|-------------|
| projects | array | Lista de projetos do usuário |
| total | number | Total de projetos |
| page | number | Página atual |

**Obter detalhes de um projeto**
```
GET /api/projects/:id
```

Response:
| Param Name | Param Type | Description |
|------------|------------|-------------|
| project | object | Detalhes completos do projeto |
| files | array | Arquivos do projeto |
| analysis | object | Análise original |
| status | string | Status atual do projeto |

## 5. Arquitetura do Servidor

```mermaid
graph TD
    A[Client Request] --> B[API Gateway]
    B --> C[Authentication Middleware]
    C --> D[Rate Limiting Middleware]
    D --> E[Request Validation]
    E --> F[Controller Layer]
    F --> G[Service Layer]
    G --> H[Repository Layer]
    H --> I[(Supabase Database)]
    
    G --> J[External AI APIs]
    G --> K[Web Scraping Engine]
    
    subgraph "Middleware Stack"
        C
        D
        E
    end
    
    subgraph "Application Layers"
        F
        G
        H
    end
    
    subgraph "External Dependencies"
        I
        J
        K
    end
```

## 6. Modelo de Dados

### 6.1 Diagrama de Entidades

```mermaid
erDiagram
    USERS ||--o{ PROJECTS : creates
    USERS ||--o{ ANALYSES : performs
    PROJECTS ||--|| ANALYSES : based_on
    PROJECTS ||--o{ PROJECT_FILES : contains
    ANALYSES ||--o{ ANALYSIS_FEATURES : has
    ANALYSES ||--o{ ANALYSIS_SCREENSHOTS : includes
    
    USERS {
        uuid id PK
        string email
        string name
        string plan
        integer usage_count
        timestamp created_at
        timestamp updated_at
    }
    
    ANALYSES {
        uuid id PK
        uuid user_id FK
        string url
        string status
        json metadata
        json technologies
        timestamp created_at
        timestamp completed_at
    }
    
    PROJECTS {
        uuid id PK
        uuid user_id FK
        uuid analysis_id FK
        string name
        string framework
        string status
        json configuration
        timestamp created_at
        timestamp updated_at
    }
    
    PROJECT_FILES {
        uuid id PK
        uuid project_id FK
        string file_path
        text content
        string file_type
        timestamp created_at
    }
    
    ANALYSIS_FEATURES {
        uuid id PK
        uuid analysis_id FK
        string feature_type
        string feature_name
        json feature_data
        float confidence_score
    }
    
    ANALYSIS_SCREENSHOTS {
        uuid id PK
        uuid analysis_id FK
        string screenshot_url
        string page_type
        json viewport_data
    }
```

### 6.2 Definições DDL

**Tabela de Usuários**
```sql
-- Criar tabela de usuários
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    plan VARCHAR(20) DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'enterprise')),
    usage_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Políticas RLS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own data" ON users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own data" ON users FOR UPDATE USING (auth.uid() = id);
```

**Tabela de Análises**
```sql
-- Criar tabela de análises
CREATE TABLE analyses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    metadata JSONB DEFAULT '{}',
    technologies JSONB DEFAULT '[]',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE
);

-- Índices
CREATE INDEX idx_analyses_user_id ON analyses(user_id);
CREATE INDEX idx_analyses_status ON analyses(status);
CREATE INDEX idx_analyses_created_at ON analyses(created_at DESC);

-- Políticas RLS
ALTER TABLE analyses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own analyses" ON analyses FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create analyses" ON analyses FOR INSERT WITH CHECK (auth.uid() = user_id);
```

**Tabela de Projetos**
```sql
-- Criar tabela de projetos
CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    analysis_id UUID REFERENCES analyses(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    framework VARCHAR(50) NOT NULL,
    status VARCHAR(20) DEFAULT 'generating' CHECK (status IN ('generating', 'ready', 'deployed', 'failed')),
    configuration JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices
CREATE INDEX idx_projects_user_id ON projects(user_id);
CREATE INDEX idx_projects_analysis_id ON projects(analysis_id);
CREATE INDEX idx_projects_status ON projects(status);

-- Políticas RLS
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own projects" ON projects FOR ALL USING (auth.uid() = user_id);
```

**Tabela de Arquivos de Projeto**
```sql
-- Criar tabela de arquivos de projeto
CREATE TABLE project_files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    file_path TEXT NOT NULL,
    content TEXT,
    file_type VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices
CREATE INDEX idx_project_files_project_id ON project_files(project_id);
CREATE INDEX idx_project_files_file_type ON project_files(file_type);

-- Políticas RLS
ALTER TABLE project_files ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can access files of own projects" ON project_files 
FOR ALL USING (
    project_id IN (
        SELECT id FROM projects WHERE user_id = auth.uid()
    )
);
```

**Tabela de Features de Análise**
```sql
-- Criar tabela de features identificadas
CREATE TABLE analysis_features (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    analysis_id UUID REFERENCES analyses(id) ON DELETE CASCADE,
    feature_type VARCHAR(100) NOT NULL,
    feature_name VARCHAR(255) NOT NULL,
    feature_data JSONB DEFAULT '{}',
    confidence_score DECIMAL(3,2) DEFAULT 0.0
);

-- Índices
CREATE INDEX idx_analysis_features_analysis_id ON analysis_features(analysis_id);
CREATE INDEX idx_analysis_features_type ON analysis_features(feature_type);
CREATE INDEX idx_analysis_features_confidence ON analysis_features(confidence_score DESC);

-- Políticas RLS
ALTER TABLE analysis_features ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view features of own analyses" ON analysis_features 
FOR SELECT USING (
    analysis_id IN (
        SELECT id FROM analyses WHERE user_id = auth.uid()
    )
);
```

**Tabela de Screenshots**
```sql
-- Criar tabela de screenshots
CREATE TABLE analysis_screenshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    analysis_id UUID REFERENCES analyses(id) ON DELETE CASCADE,
    screenshot_url TEXT NOT NULL,
    page_type VARCHAR(100),
    viewport_data JSONB DEFAULT '{}'
);

-- Índices
CREATE INDEX idx_analysis_screenshots_analysis_id ON analysis_screenshots(analysis_id);
CREATE INDEX idx_analysis_screenshots_page_type ON analysis_screenshots(page_type);

-- Políticas RLS
ALTER TABLE analysis_screenshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view screenshots of own analyses" ON analysis_screenshots 
FOR SELECT USING (
    analysis_id IN (
        SELECT id FROM analyses WHERE user_id = auth.uid()
    )
);
```

**Dados Iniciais**
```sql
-- Inserir dados de exemplo para desenvolvimento
INSERT INTO users (id, email, name, plan) VALUES 
('550e8400-e29b-41d4-a716-446655440000', 'demo@clonegpt.com', 'Demo User', 'pro');

INSERT INTO analyses (user_id, url, status, metadata, technologies) VALUES 
('550e8400-e29b-41d4-a716-446655440000', 'https://example.com', 'completed', 
 '{"title": "Example App", "description": "Demo application"}', 
 '["React", "TypeScript", "TailwindCSS"]');
```

## 7. Configurações de Segurança

### 7.1 Autenticação e Autorização

- **Supabase Auth**: Gerenciamento completo de usuários
- **JWT Tokens**: Autenticação stateless
- **Row Level Security (RLS)**: Isolamento de dados por usuário
- **Rate Limiting**: Proteção contra abuso de API

### 7.2 Validação de Dados

- **Zod**: Validação de schemas TypeScript
- **Sanitização**: Limpeza de inputs do usuário
- **CORS**: Configuração adequada para frontend
- **Helmet**: Headers de segurança HTTP

### 7.3 Monitoramento e Logs

- **Winston**: Sistema de logging estruturado
- **Sentry**: Monitoramento de erros em produção
- **Metrics**: Coleta de métricas de performance
- **Health Checks**: Endpoints de saúde do sistema

## 8. Estratégia de Deploy

### 8.1 Ambientes

- **Development**: Local com Docker Compose
- **Staging**: Railway para testes
- **Production**: Vercel (Frontend) + Railway (Backend)

### 8.2 CI/CD Pipeline

```yaml
# .github/workflows/deploy.yml
name: Deploy CloneGPT

on:
  push:
    branches: [main, develop]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - run: npm ci
      - run: npm run test
      - run: npm run lint
      - run: npm run type-check

  deploy-frontend:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Deploy to Vercel
        uses: amondnet/vercel-action@v20
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.ORG_ID }}
          vercel-project-id: ${{ secrets.PROJECT_ID }}

  deploy-backend:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Deploy to Railway
        uses: bervProject/railway-deploy@v1.0.0
        with:
          railway_token: ${{ secrets.RAILWAY_TOKEN }}
          service: clonegpt-api
```

### 8.3 Variáveis de Ambiente

```bash
# Backend (.env)
NODE_ENV=production
PORT=3001
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_KEY=your-service-key
OPENAI_API_KEY=your-openai-key
ANTHROPIC_API_KEY=your-anthropic-key
JWT_SECRET=your-jwt-secret
CORS_ORIGIN=https://clonegpt.com

# Frontend (.env.local)
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
NEXT_PUBLIC_API_URL=https://api.clonegpt.com
```

## 9. Monitoramento e Observabilidade

### 9.1 Métricas de Sistema

- **Response Time**: Tempo de resposta das APIs
- **Throughput**: Requisições por segundo
- **Error Rate**: Taxa de erros por endpoint
- **Database Performance**: Tempo de query e conexões

### 9.2 Métricas de Negócio

- **User Engagement**: Tempo de sessão, páginas visitadas
- **Feature Usage**: Adoção de funcionalidades
- **Conversion Funnel**: Taxa de conversão por etapa
- **Revenue Metrics**: MRR, churn, LTV

### 9.3 Alertas

- **Error Rate > 5%**: Alerta crítico
- **Response Time > 2s**: Alerta de performance
- **Database Connections > 80%**: Alerta de capacidade
- **Disk Usage > 85%**: Alerta de armazenamento

---

*Esta arquitetura técnica fornece a base sólida para implementação do CloneGPT, seguindo as melhores práticas de desenvolvimento e escalabilidade.*
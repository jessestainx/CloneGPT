# Project Structure & Organization

## Root Directory Layout
```
├── app/                    # Next.js 14 App Router pages
├── components/             # Reusable React components
├── lib/                    # Core business logic and utilities
├── hooks/                  # Custom React hooks
├── types/                  # TypeScript type definitions
├── contexts/               # React Context providers
├── prisma/                 # Database schema and migrations
├── public/                 # Static assets
├── __tests__/              # Test files
├── scripts/                # Database and deployment scripts
└── docs/                   # Project documentation
```

## Key Conventions

### File Naming
- **Components**: PascalCase (e.g., `AnalysisCard.tsx`)
- **Pages**: lowercase with hyphens (e.g., `app/dashboard/page.tsx`)
- **Utilities**: camelCase (e.g., `lib/code-generator.ts`)
- **Types**: PascalCase interfaces/types in `types/index.ts`

### Component Structure
- Use `'use client'` directive for client components
- Default exports for page components
- Named exports for utility components
- Props interfaces defined inline or in types file

### API Routes
- Located in `app/api/` following App Router conventions
- RESTful naming: `/api/analyze`, `/api/generate`, `/api/deploy`
- Middleware applied via `middleware.ts` for auth, rate limiting, security

### Database Layer
- Prisma models in `prisma/schema.prisma`
- Database utilities in `lib/database.ts`
- Migration scripts in `scripts/` directory
- Singleton pattern for Prisma client

### State Management
- Server state: SWR for caching and synchronization
- Client state: React useState/useContext
- Global app state: `contexts/AppContext.tsx`

### Styling Approach
- Tailwind CSS utility classes
- Custom theme extensions in `tailwind.config.js`
- Component-specific styles avoided (utility-first)
- Responsive design with mobile-first approach

### Import Patterns
- Absolute imports using `@/` alias (configured in tsconfig.json)
- External libraries imported first
- Internal modules grouped by type (components, lib, types)
- Relative imports only for same-directory files
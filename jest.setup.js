import '@testing-library/jest-dom'

// Polyfill for Next.js web APIs
import { TextEncoder, TextDecoder } from 'util'
import { ReadableStream } from 'stream/web'

// Add web APIs to global scope
Object.assign(global, {
  TextEncoder,
  TextDecoder,
  ReadableStream,
  Request: class MockRequest {
    constructor(url, options = {}) {
      this.url = url
      this.method = options.method || 'GET'
      this.headers = new Headers(options.headers)
      this._body = options.body
    }
    
    async json() {
      return JSON.parse(this._body || '{}')
    }
    
    async text() {
      return this._body || ''
    }
  },
  Response: class MockResponse {
    constructor(body, options = {}) {
      this.body = body
      this.status = options.status || 200
      this.statusText = options.statusText || 'OK'
      this.headers = new Headers(options.headers)
    }
    
    async json() {
      return JSON.parse(this.body || '{}')
    }
    
    async text() {
      return this.body || ''
    }
  },
  Headers: class MockHeaders {
    constructor(init = {}) {
      this._headers = new Map()
      if (init) {
        Object.entries(init).forEach(([key, value]) => {
          this._headers.set(key.toLowerCase(), value)
        })
      }
    }
    
    get(name) {
      return this._headers.get(name.toLowerCase())
    }
    
    set(name, value) {
      this._headers.set(name.toLowerCase(), value)
    }
    
    has(name) {
      return this._headers.has(name.toLowerCase())
    }
  }
})

// Mock Next.js router
jest.mock('next/navigation', () => ({
  useRouter() {
    return {
      push: jest.fn(),
      replace: jest.fn(),
      prefetch: jest.fn(),
      back: jest.fn(),
      forward: jest.fn(),
      refresh: jest.fn(),
    }
  },
  useSearchParams() {
    return new URLSearchParams()
  },
  usePathname() {
    return '/'
  },
  useParams() {
    return {}
  }
}))

// Mock Next.js server components
jest.mock('next/server', () => ({
  NextRequest: global.Request,
  NextResponse: {
    json: (data, options = {}) => {
      const response = new global.Response(JSON.stringify(data), {
        status: options.status || 200,
        headers: {
          'Content-Type': 'application/json',
          ...options.headers
        }
      })
      return response
    },
    redirect: (url, status = 302) => {
      return new global.Response(null, {
        status,
        headers: { Location: url }
      })
    }
  }
}))

// Mock NextAuth
jest.mock('next-auth/react', () => ({
  useSession() {
    return {
      data: {
        user: {
          id: 'test-user-id',
          email: 'test@example.com',
          name: 'Test User',
          role: 'admin'
        }
      },
      status: 'authenticated'
    }
  },
  signIn: jest.fn(),
  signOut: jest.fn(),
  getSession: jest.fn()
}))

// Removed unnecessary mocks that were causing module resolution errors

// Mock config service
jest.mock('@/lib/config', () => ({
  getConfig: jest.fn(() => ({
    app: {
      name: 'CloneGPT',
      version: '1.0.0',
      environment: 'test',
      url: 'http://localhost:3000'
    },
    database: {
      url: 'postgresql://test:test@localhost:5432/test',
      maxConnections: 10,
      connectionTimeout: 10000
    },
    integrations: {
      openai: {
        enabled: true,
        apiKey: 'sk-test-key',
        model: 'gpt-4',
        maxTokens: 2000,
        temperature: 0.3
      },
      stripe: {
        enabled: true,
        secretKey: 'sk_test_key',
        publishableKey: 'pk_test_key',
        webhookSecret: 'whsec_test'
      },
      github: {
        enabled: true,
        token: 'ghp_test_key',
        webhookSecret: 'test-secret'
      },
      vercel: {
        enabled: true,
        token: 'test-token',
        webhookSecret: 'test-secret'
      },
      email: {
        enabled: true,
        provider: 'mock',
        apiKey: 'test-key',
        fromEmail: 'test@example.com',
        fromName: 'Test'
      },
      analytics: {
        enabled: true,
        provider: 'mock',
        apiKey: 'test-key'
      },
      storage: {
        enabled: true,
        provider: 'mock'
      }
    },
    features: {
      enableMocks: true,
      enableRateLimit: false,
      enableAnalytics: false,
      enableCaching: true
    },
    security: {
      enableRateLimit: false,
      rateLimitWindow: 900000,
      rateLimitMax: 100,
      enableCors: true,
      corsOrigins: ['http://localhost:3000']
    }
  })),
  validateConfig: jest.fn(() => ({ valid: true, errors: [] })),
  isDevelopment: jest.fn(() => false),
  isProduction: jest.fn(() => false)
}))

// Monitoring service mock removed - using real implementation for tests

// Mock Redis
jest.mock('ioredis', () => {
  const mockRedis = {
    get: jest.fn().mockImplementation(() => Promise.resolve(null)),
    setex: jest.fn().mockImplementation(() => Promise.resolve('OK')),
    del: jest.fn().mockImplementation(() => Promise.resolve(1)),
    keys: jest.fn().mockImplementation(() => Promise.resolve([])),
    on: jest.fn(),
    info: jest.fn().mockImplementation(() => Promise.resolve({})),
    dbsize: jest.fn().mockImplementation(() => Promise.resolve(0))
  };

  return {
    Redis: jest.fn().mockImplementation(() => mockRedis),
    default: jest.fn().mockImplementation(() => mockRedis)
  };
});

// Mock Upstash Redis
jest.mock('@upstash/redis', () => ({
  createClient: jest.fn().mockImplementation(() => ({
    get: jest.fn().mockImplementation(() => Promise.resolve(null)),
    setex: jest.fn().mockImplementation(() => Promise.resolve('OK')),
    del: jest.fn().mockImplementation(() => Promise.resolve(1)),
    keys: jest.fn().mockImplementation(() => Promise.resolve([])),
    info: jest.fn().mockImplementation(() => Promise.resolve({})),
    dbsize: jest.fn().mockImplementation(() => Promise.resolve(0))
  }))
}))

// Test environment setup
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'file:./test.db';
process.env.REDIS_URL = 'redis://localhost:6379';
process.env.CACHE_TTL = '3600';

// Mock Prisma Client
const mockAnalysis = {
  id: 'test-id',
  url: 'https://example.com',
  userId: 'test-user',
  status: 'PENDING',
  createdAt: new Date(),
  updatedAt: new Date()
};

const mockPrismaClient = {
  analysis: {
    create: jest.fn().mockResolvedValue(mockAnalysis),
    update: jest.fn().mockResolvedValue({...mockAnalysis, status: 'COMPLETED'}),
    findUnique: jest.fn().mockResolvedValue(mockAnalysis),
    findMany: jest.fn().mockResolvedValue([mockAnalysis])
  },
  user: {
    findUnique: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({}),
    update: jest.fn().mockResolvedValue({})
  },
  $on: jest.fn(),
  $disconnect: jest.fn().mockResolvedValue(undefined)
};

jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => mockPrismaClient)
}));

// Make mockPrismaClient available globally
global.mockPrismaClient = mockPrismaClient;

// Mock environment variables
process.env.NEXTAUTH_SECRET = 'test-secret'
process.env.NEXTAUTH_URL = 'http://localhost:3000'

// Mock fetch globally
global.fetch = jest.fn()

// Mock console methods to reduce noise in tests
global.console = {
  ...console,
  log: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}

// Removed database mock - using Prisma mock in test file instead

// Setup test environment
beforeEach(() => {
  jest.clearAllMocks()
  fetch.mockClear()
})

afterEach(() => {
  jest.restoreAllMocks()
})
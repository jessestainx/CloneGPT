interface CodeGenerationResult {
  files: Record<string, string>
  structure: string[]
  instructions: string
  deployUrl?: string
  techStack: {
    frontend: string
    backend: string
    database: string
    deployment: string
  }
}

interface ProjectTemplate {
  name: string
  files: Record<string, string>
  dependencies: Record<string, string>
  devDependencies: Record<string, string>
  scripts: Record<string, string>
}

export class CodeGenerator {
  private templates: Record<string, ProjectTemplate> = {
    'nextjs-saas': {
      name: 'Next.js SaaS Template',
      files: {},
      dependencies: {
        'next': '^14.0.4',
        'react': '^18.2.0',
        'react-dom': '^18.2.0',
        '@prisma/client': '^5.7.1',
        'next-auth': '^4.24.11',
        'stripe': '^14.7.0',
        'tailwindcss': '^3.3.0',
        'typescript': '^5.3.3'
      },
      devDependencies: {
        '@types/node': '^20.10.5',
        '@types/react': '^18.2.45',
        'prisma': '^5.7.1',
        'eslint': '^8.56.0',
        'eslint-config-next': '^14.0.4'
      },
      scripts: {
        'dev': 'next dev',
        'build': 'next build',
        'start': 'next start',
        'lint': 'next lint',
        'db:push': 'prisma db push',
        'db:generate': 'prisma generate'
      }
    },
    'react-spa': {
      name: 'React SPA Template',
      files: {},
      dependencies: {
        'react': '^18.2.0',
        'react-dom': '^18.2.0',
        'react-router-dom': '^6.8.0',
        'axios': '^1.6.0',
        'tailwindcss': '^3.3.0'
      },
      devDependencies: {
        '@vitejs/plugin-react': '^4.2.0',
        'vite': '^5.0.0',
        'typescript': '^5.3.3'
      },
      scripts: {
        'dev': 'vite',
        'build': 'vite build',
        'preview': 'vite preview'
      }
    },
    'vue-app': {
      name: 'Vue.js App Template',
      files: {},
      dependencies: {
        'vue': '^3.4.0',
        'vue-router': '^4.2.0',
        'pinia': '^2.1.0',
        'axios': '^1.6.0'
      },
      devDependencies: {
        '@vitejs/plugin-vue': '^5.0.0',
        'vite': '^5.0.0',
        'typescript': '^5.3.3'
      },
      scripts: {
        'dev': 'vite',
        'build': 'vite build'
      }
    }
  }

  private architecturePatterns = {
    'mvc': 'Model-View-Controller pattern',
    'mvvm': 'Model-View-ViewModel pattern', 
    'clean': 'Clean Architecture pattern',
    'microservices': 'Microservices architecture',
    'serverless': 'Serverless architecture'
  }

  async generateMVP(analysis: any, options?: {
    framework?: 'nextjs' | 'react' | 'vue'
    architecture?: 'mvc' | 'clean' | 'microservices'
    features?: string[]
    testing?: boolean
  }): Promise<CodeGenerationResult> {
    const appName = analysis.cloneStrategy?.name || 'CloneApp'
    const framework = options?.framework || 'nextjs'
    const templateKey = framework === 'nextjs' ? 'nextjs-saas' : 
                       framework === 'react' ? 'react-spa' : 'vue-app'
    
    const template = this.templates[templateKey]
    const files = this.generateFiles(appName, analysis, template, options)
    
    // Add testing files if requested
    if (options?.testing) {
      Object.assign(files, this.generateTestFiles(appName, framework))
    }

    // Add architecture-specific files
    if (options?.architecture) {
      Object.assign(files, this.generateArchitectureFiles(options.architecture))
    }
    
    return {
      files,
      structure: this.generateStructure(framework, options),
      instructions: this.generateInstructions(appName, framework),
      techStack: this.getTechStack(framework)
    }
  }

  private generateFiles(
    appName: string, 
    analysis: any, 
    template: ProjectTemplate,
    options?: any
  ): Record<string, string> {
    const files: Record<string, string> = {}
    
    files['package.json'] = JSON.stringify({
      name: appName.toLowerCase().replace(/\s+/g, '-'),
      version: '1.0.0',
      description: analysis.cloneStrategy?.positioning || 'A modern SaaS application',
      scripts: template.scripts,
      dependencies: template.dependencies,
      devDependencies: template.devDependencies
    }, null, 2)
    
    files['app/page.tsx'] = `import { Header } from '@/components/Header'
import { Footer } from '@/components/Footer'

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <Header />
      <main className="container mx-auto px-4 py-16">
        <div className="text-center">
          <h1 className="text-5xl font-bold text-gray-900 mb-6">
            ${appName}
          </h1>
          <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
            ${analysis.cloneStrategy?.positioning || 'A better way to solve your problems'}
          </p>
          <div className="space-x-4">
            <button className="bg-blue-600 text-white px-8 py-3 rounded-lg font-semibold hover:bg-blue-700 transition">
              Get Started Free
            </button>
            <button className="border border-gray-300 text-gray-700 px-8 py-3 rounded-lg font-semibold hover:bg-gray-50 transition">
              Learn More
            </button>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}`
    
    files['components/Header.tsx'] = `export function Header() {
  return (
    <header className="bg-white shadow-sm">
      <div className="container mx-auto px-4 py-4 flex justify-between items-center">
        <div className="text-2xl font-bold text-blue-600">${appName}</div>
        <nav className="space-x-6">
          <a href="#" className="text-gray-600 hover:text-gray-900">Features</a>
          <a href="#" className="text-gray-600 hover:text-gray-900">Pricing</a>
          <button className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition">
            Sign In
          </button>
        </nav>
      </div>
    </header>
  )
}`
    
    files['components/Footer.tsx'] = `export function Footer() {
  return (
    <footer className="bg-gray-900 text-white py-12">
      <div className="container mx-auto px-4 text-center">
        <p>&copy; 2024 ${appName}. All rights reserved.</p>
      </div>
    </footer>
  )
}`
    
    files['README.md'] = `# ${appName}

${analysis.cloneStrategy?.positioning || 'A modern SaaS application'}

## Getting Started

1. Install dependencies: \`npm install\`
2. Run development server: \`npm run dev\`
3. Open [http://localhost:3000](http://localhost:3000)

## Tech Stack

- Next.js 14 + TypeScript
- Tailwind CSS
- Prisma + PostgreSQL
- NextAuth.js
- Stripe

## License

MIT`
    
    return files
  }

  private generateStructure(framework = 'nextjs', options?: any): string[] {
    const baseStructure = ['package.json', 'README.md']
    
    if (framework === 'nextjs') {
      return [
        ...baseStructure,
        'app/',
        '  page.tsx',
        '  layout.tsx',
        'components/',
        '  Header.tsx',
        '  Footer.tsx',
        'lib/',
        '  utils.ts',
        ...(options?.testing ? ['__tests__/', '  components/', '    Header.test.tsx'] : [])
      ]
    }
    
    if (framework === 'react') {
      return [
        ...baseStructure,
        'src/',
        '  App.tsx',
        '  main.tsx',
        '  components/',
        '    Header.tsx',
        '  pages/',
        '    Home.tsx',
        'public/',
        '  index.html'
      ]
    }
    
    return baseStructure
  }

  private generateTestFiles(appName: string, framework: string): Record<string, string> {
    const files: Record<string, string> = {}
    
    if (framework === 'nextjs') {
      files['jest.config.js'] = `module.exports = {
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  moduleNameMapping: {
    '^@/(.*)$': '<rootDir>/$1'
  }
}`
      
      files['jest.setup.js'] = `import '@testing-library/jest-dom'`
      
      files['__tests__/components/Header.test.tsx'] = `import { render, screen } from '@testing-library/react'
import { Header } from '@/components/Header'

describe('Header', () => {
  it('renders the app name', () => {
    render(<Header />)
    expect(screen.getByText('${appName}')).toBeInTheDocument()
  })
})`
    }
    
    return files
  }

  private generateArchitectureFiles(architecture: string): Record<string, string> {
    const files: Record<string, string> = {}
    
    if (architecture === 'clean') {
      files['src/domain/entities/User.ts'] = `export interface User {
  id: string
  email: string
  name: string
}`
      
      files['src/domain/repositories/UserRepository.ts'] = `import { User } from '../entities/User'

export interface UserRepository {
  findById(id: string): Promise<User | null>
  save(user: User): Promise<void>
}`
      
      files['src/infrastructure/repositories/PrismaUserRepository.ts'] = `import { UserRepository } from '../../domain/repositories/UserRepository'
import { User } from '../../domain/entities/User'
import { prisma } from '../database/prisma'

export class PrismaUserRepository implements UserRepository {
  async findById(id: string): Promise<User | null> {
    return await prisma.user.findUnique({ where: { id } })
  }
  
  async save(user: User): Promise<void> {
    await prisma.user.upsert({
      where: { id: user.id },
      update: user,
      create: user
    })
  }
}`
    }
    
    return files
  }

  private getTechStack(framework: string) {
    const stacks = {
      'nextjs': {
        frontend: 'Next.js 14 + TypeScript + Tailwind CSS',
        backend: 'Next.js API Routes + Prisma ORM',
        database: 'PostgreSQL',
        deployment: 'Vercel'
      },
      'react': {
        frontend: 'React 18 + TypeScript + Vite',
        backend: 'Node.js + Express',
        database: 'PostgreSQL',
        deployment: 'Netlify'
      },
      'vue': {
        frontend: 'Vue 3 + TypeScript + Vite',
        backend: 'Node.js + Express',
        database: 'PostgreSQL', 
        deployment: 'Netlify'
      }
    }
    
    return stacks[framework as keyof typeof stacks] || stacks.nextjs
  }

  private generateInstructions(appName: string, framework: string): string {
    const frameworkInfo = {
      'nextjs': 'Next.js 14 + TypeScript + Tailwind CSS',
      'react': 'React 18 + TypeScript + Vite',
      'vue': 'Vue 3 + TypeScript + Vite'
    }
    
    const selectedFramework = frameworkInfo[framework as keyof typeof frameworkInfo] || frameworkInfo.nextjs
    
    return `# ${appName} - Setup Instructions

## Tech Stack
- ${selectedFramework}

## Quick Start
1. Extract files to new directory
2. Run: npm install
3. Run: npm run dev
4. Open http://localhost:3000

## Development
- Estimated development time: 2-4 weeks for MVP
- Framework: ${framework}
- Styling: Tailwind CSS
- Database: PostgreSQL (if applicable)

## Next Steps
- Customize branding and colors
- Add authentication system
- Implement core features
- Deploy to production`
  }
}

export const codeGenerator = new CodeGenerator()

export async function generateCode(websiteData: any, userId: string) {
  return codeGenerator.generateMVP(websiteData)
}
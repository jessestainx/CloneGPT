import { CodeGenerator, generateCode } from '@/lib/code-generator'

describe('CodeGenerator', () => {
  let codeGenerator: CodeGenerator
  
  const mockAnalysis = {
    cloneStrategy: {
      name: 'TestApp',
      positioning: 'A revolutionary test application'
    },
    features: ['authentication', 'dashboard', 'payments'],
    techStack: {
      frontend: 'React',
      backend: 'Node.js',
      database: 'PostgreSQL'
    }
  }

  beforeEach(() => {
    codeGenerator = new CodeGenerator()
  })

  describe('generateMVP', () => {
    it('should generate Next.js MVP with default options', async () => {
      const result = await codeGenerator.generateMVP(mockAnalysis)
      
      expect(result).toHaveProperty('files')
      expect(result).toHaveProperty('structure')
      expect(result).toHaveProperty('instructions')
      expect(result).toHaveProperty('techStack')
      
      // Check essential files are generated
      const filesKeys = Object.keys(result.files)
      expect(filesKeys).toContain('package.json')
      expect(filesKeys).toContain('app/page.tsx')
      expect(filesKeys).toContain('components/Header.tsx')
      expect(filesKeys).toContain('components/Footer.tsx')
      expect(filesKeys).toContain('README.md')
      
      // Verify package.json structure
      const packageJson = JSON.parse(result.files['package.json'])
      expect(packageJson.name).toBe('testapp')
      expect(packageJson.description).toBe('A revolutionary test application')
      expect(packageJson.dependencies).toHaveProperty('next')
      expect(packageJson.dependencies).toHaveProperty('react')
      
      // Check tech stack
      expect(result.techStack.frontend).toContain('Next.js')
      expect(result.techStack.backend).toContain('Next.js API Routes')
      expect(result.techStack.database).toBe('PostgreSQL')
    })

    it('should generate React SPA with specified framework', async () => {
      const result = await codeGenerator.generateMVP(mockAnalysis, {
        framework: 'react'
      })
      
      const packageJson = JSON.parse(result.files['package.json'])
      expect(packageJson.dependencies).toHaveProperty('react')
      expect(packageJson.dependencies).toHaveProperty('react-router-dom')
      expect(packageJson.dependencies).not.toHaveProperty('next')
      
      expect(result.techStack.frontend).toContain('React 18')
      expect(result.techStack.deployment).toBe('Netlify')
    })

    it('should generate Vue app with specified framework', async () => {
      const result = await codeGenerator.generateMVP(mockAnalysis, {
        framework: 'vue'
      })
      
      const packageJson = JSON.parse(result.files['package.json'])
      expect(packageJson.dependencies).toHaveProperty('vue')
      expect(packageJson.dependencies).toHaveProperty('vue-router')
      expect(packageJson.dependencies).toHaveProperty('pinia')
      
      expect(result.techStack.frontend).toContain('Vue 3')
    })

    it('should include testing files when testing option is enabled', async () => {
      const result = await codeGenerator.generateMVP(mockAnalysis, {
        framework: 'nextjs',
        testing: true
      })
      
      const filesKeys = Object.keys(result.files)
      expect(filesKeys).toContain('jest.config.js')
      expect(filesKeys).toContain('jest.setup.js')
      expect(filesKeys).toContain('__tests__/components/Header.test.tsx')
      
      // Check jest config content
      expect(result.files['jest.config.js']).toContain('testEnvironment: \'jsdom\'')
      expect(result.files['jest.setup.js']).toContain('@testing-library/jest-dom')
      
      // Check test file content
      const testFile = result.files['__tests__/components/Header.test.tsx']
      expect(testFile).toContain('TestApp')
      expect(testFile).toContain('@testing-library/react')
    })

    it('should include clean architecture files when specified', async () => {
      const result = await codeGenerator.generateMVP(mockAnalysis, {
        architecture: 'clean'
      })
      
      const filesKeys = Object.keys(result.files)
      expect(filesKeys).toContain('src/domain/entities/User.ts')
      expect(filesKeys).toContain('src/domain/repositories/UserRepository.ts')
      expect(filesKeys).toContain('src/infrastructure/repositories/PrismaUserRepository.ts')
      
      // Check entity structure
      const userEntity = result.files['src/domain/entities/User.ts']
      expect(userEntity).toContain('export interface User')
      expect(userEntity).toContain('id: string')
      expect(userEntity).toContain('email: string')
    })

    it('should handle missing clone strategy gracefully', async () => {
      const analysisWithoutStrategy = {
        features: ['basic-feature']
      }
      
      const result = await codeGenerator.generateMVP(analysisWithoutStrategy)
      
      const filesKeys = Object.keys(result.files)
      expect(filesKeys).toContain('package.json')
      const packageJson = JSON.parse(result.files['package.json'])
      expect(packageJson.name).toBe('cloneapp')
      expect(packageJson.description).toBe('A modern SaaS application')
      
      // Check default content in page
      expect(result.files['app/page.tsx']).toContain('CloneApp')
      expect(result.files['app/page.tsx']).toContain('A better way to solve your problems')
    })

    it('should generate proper file structure for different frameworks', async () => {
      const nextjsResult = await codeGenerator.generateMVP(mockAnalysis, { framework: 'nextjs' })
      const reactResult = await codeGenerator.generateMVP(mockAnalysis, { framework: 'react' })
      
      // Next.js structure
      expect(nextjsResult.structure).toContain('app/')
      expect(nextjsResult.structure).toContain('  page.tsx')
      expect(nextjsResult.structure).toContain('components/')
      
      // React structure
      expect(reactResult.structure).toContain('src/')
      expect(reactResult.structure).toContain('  App.tsx')
      expect(reactResult.structure).toContain('public/')
    })

    it('should generate comprehensive instructions', async () => {
      const result = await codeGenerator.generateMVP(mockAnalysis, {
        framework: 'nextjs'
      })
      
      expect(result.instructions).toContain('TestApp - Setup Instructions')
      expect(result.instructions).toContain('Next.js 14 + TypeScript')
      expect(result.instructions).toContain('npm install')
      expect(result.instructions).toContain('npm run dev')
      expect(result.instructions).toContain('http://localhost:3000')
      expect(result.instructions).toContain('2-4 weeks for MVP')
    })
  })

  describe('File Generation', () => {
    it('should generate valid package.json with correct dependencies', async () => {
      const result = await codeGenerator.generateMVP(mockAnalysis, {
        framework: 'nextjs'
      })
      
      const packageJson = JSON.parse(result.files['package.json'])
      
      // Check basic structure
      expect(packageJson).toHaveProperty('name')
      expect(packageJson).toHaveProperty('version', '1.0.0')
      expect(packageJson).toHaveProperty('scripts')
      expect(packageJson).toHaveProperty('dependencies')
      expect(packageJson).toHaveProperty('devDependencies')
      
      // Check Next.js specific dependencies
      expect(packageJson.dependencies.next).toMatch(/^\^14/)
      expect(packageJson.dependencies.react).toMatch(/^\^18/)
      expect(packageJson.dependencies.typescript).toMatch(/^\^5/)
      
      // Check scripts
      expect(packageJson.scripts.dev).toBe('next dev')
      expect(packageJson.scripts.build).toBe('next build')
    })

    it('should generate React components with proper structure', async () => {
      const result = await codeGenerator.generateMVP(mockAnalysis)
      
      const headerComponent = result.files['components/Header.tsx']
      expect(headerComponent).toContain('export function Header()')
      expect(headerComponent).toContain('TestApp')
      expect(headerComponent).toContain('className=')
      expect(headerComponent).toContain('Features')
      expect(headerComponent).toContain('Pricing')
      
      const footerComponent = result.files['components/Footer.tsx']
      expect(footerComponent).toContain('export function Footer()')
      expect(footerComponent).toContain('2024 TestApp')
      expect(footerComponent).toContain('All rights reserved')
    })

    it('should generate main page with app-specific content', async () => {
      const result = await codeGenerator.generateMVP(mockAnalysis)
      
      const mainPage = result.files['app/page.tsx']
      expect(mainPage).toContain('TestApp')
      expect(mainPage).toContain('A revolutionary test application')
      expect(mainPage).toContain('Get Started Free')
      expect(mainPage).toContain('Learn More')
      expect(mainPage).toContain('from-blue-50 to-indigo-100')
    })

    it('should generate README with project information', async () => {
      const result = await codeGenerator.generateMVP(mockAnalysis)
      
      const readme = result.files['README.md']
      expect(readme).toContain('# TestApp')
      expect(readme).toContain('A revolutionary test application')
      expect(readme).toContain('npm install')
      expect(readme).toContain('npm run dev')
      expect(readme).toContain('Next.js 14 + TypeScript')
      expect(readme).toContain('MIT')
    })
  })

  describe('generateCode function', () => {
    it('should be a wrapper for CodeGenerator.generateMVP', async () => {
      const result = await generateCode(mockAnalysis, 'user123')
      
      expect(result).toHaveProperty('files')
      expect(result).toHaveProperty('structure')
      expect(result).toHaveProperty('instructions')
      expect(result).toHaveProperty('techStack')
      
      // Should generate the same result as direct call
      const directResult = await codeGenerator.generateMVP(mockAnalysis)
      expect(Object.keys(result.files)).toEqual(Object.keys(directResult.files))
    })
  })

  describe('Edge Cases', () => {
    it('should handle empty analysis object', async () => {
      const result = await codeGenerator.generateMVP({})
      
      expect(result).toHaveProperty('files')
      expect(result.files).toBeDefined()
      expect(typeof result.files).toBe('object')
      
      // Check if files exist using different methods
      const filesKeys = Object.keys(result.files)
      expect(filesKeys).toContain('package.json')
      expect(filesKeys).toContain('app/page.tsx')
      
      // Direct access test
      expect(result.files['package.json']).toBeDefined()
      expect(result.files['app/page.tsx']).toBeDefined()
      
      const packageJson = JSON.parse(result.files['package.json'])
      expect(packageJson.name).toBe('cloneapp')
      expect(packageJson.dependencies).toHaveProperty('next') // Should default to Next.js
    })

    it('should handle invalid framework option', async () => {
      const result = await codeGenerator.generateMVP(mockAnalysis, {
        framework: 'invalid' as any
      })
      
      // Should default to Vue (vue-app template) for invalid frameworks
      const packageJson = JSON.parse(result.files['package.json'])
      expect(packageJson.dependencies).toHaveProperty('vue')
    })

    it('should handle special characters in app name', async () => {
      const analysisWithSpecialChars = {
        cloneStrategy: {
          name: 'My-App@2024!',
          positioning: 'Test app'
        }
      }
      
      const result = await codeGenerator.generateMVP(analysisWithSpecialChars)
      const packageJson = JSON.parse(result.files['package.json'])
      
      // Should sanitize name for package.json (replace spaces with hyphens, lowercase)
      expect(packageJson.name).toBe('my-app@2024!')
    })
  })
})
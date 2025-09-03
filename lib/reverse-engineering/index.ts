import { CodeAnalyzer } from './analyzers/code-analyzer'
import { ArchitectureExtractor } from './extractors/architecture-extractor'
import { PatternDetector } from './detectors/pattern-detector'
import { ApplicationReconstructor } from './reconstructors/app-reconstructor'
import { DatabaseAnalyzer } from './analyzers/database-analyzer'
import { APIAnalyzer } from './analyzers/api-analyzer'
import { UIAnalyzer } from './analyzers/ui-analyzer'
import { SecurityAnalyzer } from './analyzers/security-analyzer'
import { logger } from '../logger'

export interface ReverseEngineeringConfig {
  enableCodeAnalysis: boolean
  enableArchitectureExtraction: boolean
  enablePatternDetection: boolean
  enableDatabaseAnalysis: boolean
  enableAPIAnalysis: boolean
  enableUIAnalysis: boolean
  enableSecurityAnalysis: boolean
  outputFormat: 'json' | 'markdown' | 'yaml'
  includeSourceMaps: boolean
  generateDocumentation: boolean
}

export interface ReverseEngineeringResult {
  metadata: {
    analyzedAt: Date
    sourceType: 'repository' | 'url' | 'files'
    source: string
    analysisTime: number
  }
  codeAnalysis?: CodeAnalysisResult
  architecture?: ArchitectureResult
  patterns?: PatternDetectionResult
  database?: DatabaseAnalysisResult
  api?: APIAnalysisResult
  ui?: UIAnalysisResult
  security?: SecurityAnalysisResult
  reconstruction?: ReconstructionResult
}

export interface CodeAnalysisResult {
  languages: Array<{
    name: string
    percentage: number
    files: number
    lines: number
  }>
  frameworks: Array<{
    name: string
    version?: string
    confidence: number
    files: string[]
  }>
  dependencies: Array<{
    name: string
    version: string
    type: 'production' | 'development'
    source: string
  }>
  complexity: {
    cyclomatic: number
    cognitive: number
    maintainability: number
  }
  quality: {
    score: number
    issues: Array<{
      type: 'error' | 'warning' | 'info'
      message: string
      file: string
      line?: number
    }>
  }
}

export interface ArchitectureResult {
  type: 'monolithic' | 'microservices' | 'serverless' | 'hybrid'
  layers: Array<{
    name: string
    type: 'presentation' | 'business' | 'data' | 'infrastructure'
    components: string[]
  }>
  modules: Array<{
    name: string
    path: string
    dependencies: string[]
    exports: string[]
  }>
  dataFlow: Array<{
    from: string
    to: string
    type: 'sync' | 'async' | 'event'
  }>
}

export interface PatternDetectionResult {
  designPatterns: Array<{
    name: string
    type: 'creational' | 'structural' | 'behavioral'
    confidence: number
    locations: string[]
  }>
  architecturalPatterns: Array<{
    name: string
    confidence: number
    evidence: string[]
  }>
  antiPatterns: Array<{
    name: string
    severity: 'low' | 'medium' | 'high'
    locations: string[]
    suggestion: string
  }>
}

export interface DatabaseAnalysisResult {
  type: 'sql' | 'nosql' | 'hybrid'
  databases: Array<{
    name: string
    type: string
    tables?: Array<{
      name: string
      columns: Array<{
        name: string
        type: string
        nullable: boolean
        primaryKey: boolean
      }>
      relationships: Array<{
        type: 'oneToOne' | 'oneToMany' | 'manyToMany'
        target: string
      }>
    }>
    collections?: Array<{
      name: string
      schema?: any
    }>
  }>
  migrations: string[]
  queries: Array<{
    type: 'select' | 'insert' | 'update' | 'delete'
    complexity: number
    performance: 'good' | 'moderate' | 'poor'
  }>
}

export interface APIAnalysisResult {
  type: 'rest' | 'graphql' | 'grpc' | 'soap'
  endpoints: Array<{
    path: string
    method: string
    parameters: Array<{
      name: string
      type: string
      required: boolean
    }>
    responses: Array<{
      status: number
      schema?: any
    }>
  }>
  authentication: Array<{
    type: 'jwt' | 'oauth' | 'apikey' | 'basic'
    implementation: string
  }>
  documentation: {
    available: boolean
    format?: 'openapi' | 'swagger' | 'custom'
    coverage: number
  }
}

export interface UIAnalysisResult {
  framework: string
  components: Array<{
    name: string
    type: 'page' | 'component' | 'layout'
    props: string[]
    children: string[]
  }>
  styling: {
    approach: 'css' | 'scss' | 'styled-components' | 'tailwind' | 'css-in-js'
    files: string[]
  }
  routing: {
    type: 'client-side' | 'server-side' | 'hybrid'
    routes: Array<{
      path: string
      component: string
      protected: boolean
    }>
  }
  stateManagement: {
    library?: string
    pattern: 'redux' | 'context' | 'zustand' | 'mobx' | 'none'
  }
}

export interface SecurityAnalysisResult {
  vulnerabilities: Array<{
    type: string
    severity: 'critical' | 'high' | 'medium' | 'low'
    description: string
    file: string
    line?: number
    recommendation: string
  }>
  authentication: {
    implemented: boolean
    methods: string[]
    secure: boolean
  }
  authorization: {
    implemented: boolean
    rbac: boolean
    secure: boolean
  }
  dataProtection: {
    encryption: boolean
    validation: boolean
    sanitization: boolean
  }
}

export interface ReconstructionResult {
  projectStructure: any
  configFiles: Array<{
    name: string
    content: string
  }>
  dependencies: Array<{
    name: string
    version: string
  }>
  scripts: Array<{
    name: string
    command: string
  }>
  documentation: string
}

export class ReverseEngineeringEngine {
  private config: ReverseEngineeringConfig
  private codeAnalyzer: CodeAnalyzer
  private architectureExtractor: ArchitectureExtractor
  private patternDetector: PatternDetector
  private databaseAnalyzer: DatabaseAnalyzer
  private apiAnalyzer: APIAnalyzer
  private uiAnalyzer: UIAnalyzer
  private securityAnalyzer: SecurityAnalyzer
  private reconstructor: ApplicationReconstructor

  constructor(config: Partial<ReverseEngineeringConfig> = {}) {
    this.config = {
      enableCodeAnalysis: true,
      enableArchitectureExtraction: true,
      enablePatternDetection: true,
      enableDatabaseAnalysis: true,
      enableAPIAnalysis: true,
      enableUIAnalysis: true,
      enableSecurityAnalysis: true,
      outputFormat: 'json',
      includeSourceMaps: false,
      generateDocumentation: true,
      ...config
    }

    this.codeAnalyzer = new CodeAnalyzer()
    this.architectureExtractor = new ArchitectureExtractor()
    this.patternDetector = new PatternDetector()
    this.databaseAnalyzer = new DatabaseAnalyzer()
    this.apiAnalyzer = new APIAnalyzer()
    this.uiAnalyzer = new UIAnalyzer()
    this.securityAnalyzer = new SecurityAnalyzer()
    this.reconstructor = new ApplicationReconstructor()
  }

  async analyzeRepository(repoUrl: string): Promise<ReverseEngineeringResult> {
    const startTime = Date.now()
    logger.info('Starting reverse engineering analysis', { repoUrl })

    try {
      const result: ReverseEngineeringResult = {
        metadata: {
          analyzedAt: new Date(),
          sourceType: 'repository',
          source: repoUrl,
          analysisTime: 0
        }
      }

      // Clone repository temporarily
      const tempPath = await this.cloneRepository(repoUrl)

      // Run analyses based on configuration
      if (this.config.enableCodeAnalysis) {
        result.codeAnalysis = await this.codeAnalyzer.analyze(tempPath)
      }

      if (this.config.enableArchitectureExtraction) {
        result.architecture = await this.architectureExtractor.extract(tempPath)
      }

      if (this.config.enablePatternDetection) {
        result.patterns = await this.patternDetector.detect(tempPath)
      }

      if (this.config.enableDatabaseAnalysis) {
        result.database = await this.databaseAnalyzer.analyze(tempPath)
      }

      if (this.config.enableAPIAnalysis) {
        result.api = await this.apiAnalyzer.analyze(tempPath)
      }

      if (this.config.enableUIAnalysis) {
        result.ui = await this.uiAnalyzer.analyze(tempPath)
      }

      if (this.config.enableSecurityAnalysis) {
        result.security = await this.securityAnalyzer.analyze(tempPath)
      }

      // Generate reconstruction blueprint
      result.reconstruction = await this.reconstructor.generateBlueprint(result)

      // Cleanup temporary files
      await this.cleanup(tempPath)

      result.metadata.analysisTime = Date.now() - startTime
      logger.info('Reverse engineering analysis completed', { 
        analysisTime: result.metadata.analysisTime 
      })

      return result
    } catch (error) {
      logger.error('Reverse engineering analysis failed', { error, repoUrl })
      throw error
    }
  }

  async analyzeApplication(url: string): Promise<ReverseEngineeringResult> {
    const startTime = Date.now()
    logger.info('Starting application analysis', { url })

    try {
      const result: ReverseEngineeringResult = {
        metadata: {
          analyzedAt: new Date(),
          sourceType: 'url',
          source: url,
          analysisTime: 0
        }
      }

      // Analyze running application
      if (this.config.enableUIAnalysis) {
        result.ui = await this.uiAnalyzer.analyzeUrl(url)
      }

      if (this.config.enableAPIAnalysis) {
        result.api = await this.apiAnalyzer.analyzeUrl(url)
      }

      if (this.config.enableSecurityAnalysis) {
        result.security = await this.securityAnalyzer.analyzeUrl(url)
      }

      result.metadata.analysisTime = Date.now() - startTime
      logger.info('Application analysis completed', { 
        analysisTime: result.metadata.analysisTime 
      })

      return result
    } catch (error) {
      logger.error('Application analysis failed', { error, url })
      throw error
    }
  }

  private async cloneRepository(repoUrl: string): Promise<string> {
    // Implementation for cloning repository
    // This would use git clone or similar
    throw new Error('Repository cloning not implemented yet')
  }

  private async cleanup(path: string): Promise<void> {
    // Implementation for cleaning up temporary files
    // This would remove the cloned repository
  }

  async exportResult(result: ReverseEngineeringResult, format?: 'json' | 'markdown' | 'yaml'): Promise<string> {
    const outputFormat = format || this.config.outputFormat

    switch (outputFormat) {
      case 'json':
        return JSON.stringify(result, null, 2)
      case 'markdown':
        return this.generateMarkdownReport(result)
      case 'yaml':
        // Would need yaml library
        throw new Error('YAML export not implemented yet')
      default:
        throw new Error(`Unsupported output format: ${outputFormat}`)
    }
  }

  private generateMarkdownReport(result: ReverseEngineeringResult): string {
    let report = `# Reverse Engineering Analysis Report\n\n`
    report += `**Analyzed:** ${result.metadata.analyzedAt.toISOString()}\n`
    report += `**Source:** ${result.metadata.source}\n`
    report += `**Analysis Time:** ${result.metadata.analysisTime}ms\n\n`

    if (result.codeAnalysis) {
      report += `## Code Analysis\n\n`
      report += `### Languages\n`
      result.codeAnalysis.languages.forEach(lang => {
        report += `- **${lang.name}**: ${lang.percentage}% (${lang.files} files, ${lang.lines} lines)\n`
      })
      report += `\n`
    }

    if (result.architecture) {
      report += `## Architecture\n\n`
      report += `**Type:** ${result.architecture.type}\n\n`
      report += `### Layers\n`
      result.architecture.layers.forEach(layer => {
        report += `- **${layer.name}** (${layer.type}): ${layer.components.join(', ')}\n`
      })
      report += `\n`
    }

    if (result.security) {
      report += `## Security Analysis\n\n`
      if (result.security.vulnerabilities.length > 0) {
        report += `### Vulnerabilities\n`
        result.security.vulnerabilities.forEach(vuln => {
          report += `- **${vuln.severity.toUpperCase()}**: ${vuln.type} - ${vuln.description}\n`
        })
      } else {
        report += `No vulnerabilities detected.\n`
      }
      report += `\n`
    }

    return report
  }
}

export * from './analyzers/code-analyzer'
export * from './extractors/architecture-extractor'
export * from './detectors/pattern-detector'
export * from './reconstructors/app-reconstructor'
export * from './analyzers/database-analyzer'
export * from './analyzers/api-analyzer'
export * from './analyzers/ui-analyzer'
export * from './analyzers/security-analyzer'
import { JavaScriptParser } from './parsers/javascript-parser'
import { PHPParser } from './parsers/php-parser'
import { LanguageParser, CodeAnalysisConfig } from '@/types/code-analysis'
import { cacheManager } from './cache-manager'
import { monitoring } from './monitoring'

export class MultiLanguageCodeAnalyzer {
  private parsers: Map<string, LanguageParser>

  constructor() {
    this.parsers = new Map()
    this.parsers.set('javascript', new JavaScriptParser())
    this.parsers.set('typescript', new JavaScriptParser())
    this.parsers.set('php', new PHPParser())
  }

  private getParser(language: string): LanguageParser {
    const parser = this.parsers.get(language.toLowerCase())
    if (!parser) {
      throw new Error(`Language ${language} is not supported`)
    }
    return parser
  }

  private detectLanguage(code: string): string {
    // Simple language detection based on file content
    if (code.includes('<?php')) return 'php'
    if (code.includes('import React')) return 'typescript'
    if (code.includes('export default')) return 'typescript'
    return 'javascript'
  }

  public async analyze(code: string, config?: CodeAnalysisConfig) {
    const language = config?.language || this.detectLanguage(code)
    const cacheKey = `code-analysis:${language}:${Buffer.from(code).toString('base64')}`
    
    // Check cache first
    const cached = await cacheManager.get(cacheKey)
    if (cached) return cached
    
    try {
      const parser = this.getParser(language)
      
      // Start analysis with monitoring
      const startTime = performance.now()
      
      // Parse code to AST
      const ast = await parser.parse(code)
      
      // Parallel analysis
      const [patterns, security, quality] = await Promise.all([
        parser.detectPatterns(ast),
        parser.analyzeSecurity(code),
        parser.analyzeQuality(ast)
      ])
      
      const complexity = parser.calculateComplexity(ast)
      
      const result = {
        language,
        patterns,
        complexity,
        security,
        quality,
        analysisTime: Math.round(performance.now() - startTime)
      }
      
      // Cache results
      await cacheManager.set(cacheKey, result, 3600) // 1 hour cache
      
      // Track metrics
      monitoring.trackMetric('code_analysis_time', result.analysisTime, { language })
      monitoring.trackMetric('code_complexity', complexity, { language })
      monitoring.trackMetric('code_quality', quality.score, { language })
      
      return result
      
    } catch (error) {
      monitoring.error('Code analysis error:', { error, language })
      throw error
    }
  }

  public supportedLanguages(): string[] {
    return Array.from(this.parsers.keys())
  }

  public async addParser(language: string, parser: LanguageParser) {
    this.parsers.set(language.toLowerCase(), parser)
  }
}

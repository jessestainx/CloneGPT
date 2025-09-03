import { parse } from 'php-parser'
import { LanguageParser, SecurityAnalysis, QualityAnalysis } from '@/types/code-analysis'

export class PHPParser implements LanguageParser {
  async parse(code: string) {
    const parser = new parse({
      parser: {
        debug: false,
        locations: true,
        extractDoc: true
      },
      ast: {
        withPositions: true
      }
    })
    
    return parser.parseCode(code)
  }

  async detectPatterns(ast: any): Promise<string[]> {
    const patterns: string[] = []
    
    const visit = (node: any) => {
      switch (node.kind) {
        case 'class':
          patterns.push('Class Pattern')
          break
        case 'function':
          patterns.push('Function Pattern')
          break
        case 'trait':
          patterns.push('Trait Pattern')
          break
        case 'interface':
          patterns.push('Interface Pattern')
          break
      }
      
      // Traverse children
      if (node.children) {
        node.children.forEach((child: any) => visit(child))
      }
    }
    
    visit(ast)
    return patterns
  }

  calculateComplexity(ast: any): number {
    let complexity = 0
    
    const visit = (node: any) => {
      switch (node.kind) {
        case 'if':
        case 'while':
        case 'do':
        case 'for':
        case 'foreach':
        case 'case':
          complexity++
          break
        case 'try':
          complexity += 0.5
          break
      }
      
      // Traverse children
      if (node.children) {
        node.children.forEach((child: any) => visit(child))
      }
    }
    
    visit(ast)
    return complexity
  }

  async analyzeSecurity(code: string): Promise<SecurityAnalysis> {
    const issues: string[] = []
    
    // Security checks
    if (code.includes('eval(')) {
      issues.push('Usage of eval() detected - security risk')
    }
    if (code.includes('shell_exec(')) {
      issues.push('shell_exec() usage - security risk')
    }
    if (code.includes('$_GET') || code.includes('$_POST')) {
      issues.push('Direct superglobal usage - validate input')
    }
    if (code.includes('include(') || code.includes('require(')) {
      issues.push('Dynamic file inclusion - potential security risk')
    }
    
    const severity = issues.length > 5 ? 'high' : 
                    issues.length > 2 ? 'medium' : 'low'
    
    return { issues, severity }
  }

  async analyzeQuality(ast: any): Promise<QualityAnalysis> {
    const suggestions: string[] = []
    let score = 100
    
    const visit = (node: any) => {
      switch (node.kind) {
        case 'function':
          if (node.arguments && node.arguments.length > 3) {
            suggestions.push('Consider reducing function parameters')
            score -= 5
          }
          break
        case 'class':
          if (node.body && node.body.length > 20) {
            suggestions.push('Class has too many methods, consider splitting')
            score -= 10
          }
          break
      }
      
      // Traverse children
      if (node.children) {
        node.children.forEach((child: any) => visit(child))
      }
    }
    
    visit(ast)
    
    return {
      score: Math.max(0, score),
      suggestions: [...new Set(suggestions)] // Remove duplicates
    }
  }
}

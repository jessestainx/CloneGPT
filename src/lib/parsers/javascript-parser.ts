import { parse } from '@babel/parser'
import { LanguageParser, SecurityAnalysis, QualityAnalysis } from '@/types/code-analysis'

export class JavaScriptParser implements LanguageParser {
  async parse(code: string) {
    return parse(code, {
      sourceType: 'module',
      plugins: ['jsx', 'typescript', 'decorators-legacy']
    })
  }

  async detectPatterns(ast: any): Promise<string[]> {
    const patterns: string[] = []
    
    const visit = (node: any) => {
      switch (node.type) {
        case 'ClassDeclaration':
          patterns.push('Class Pattern')
          break
        case 'FunctionDeclaration':
          patterns.push('Module Pattern')
          break
        case 'ArrowFunctionExpression':
          patterns.push('Arrow Function Pattern')
          break
        // React Patterns
        case 'JSXElement':
          patterns.push('React Component Pattern')
          break
      }
      
      // Traverse children
      for (const key in node) {
        if (node[key] && typeof node[key] === 'object') {
          visit(node[key])
        }
      }
    }
    
    visit(ast)
    return patterns
  }

  calculateComplexity(ast: any): number {
    let complexity = 0
    
    const visit = (node: any) => {
      switch (node.type) {
        case 'IfStatement':
        case 'WhileStatement':
        case 'ForStatement':
        case 'SwitchCase':
          complexity++
          break
        case 'LogicalExpression':
          complexity += 0.5
          break
      }
      
      // Traverse children
      for (const key in node) {
        if (node[key] && typeof node[key] === 'object') {
          visit(node[key])
        }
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
    if (code.includes('innerHTML')) {
      issues.push('Direct innerHTML manipulation - XSS risk')
    }
    if (code.includes('document.write(')) {
      issues.push('document.write() usage - security risk')
    }
    if (code.match(/new\s+Function\(/)) {
      issues.push('Dynamic function creation - security risk')
    }
    
    // Check for common vulnerabilities
    if (code.includes('localStorage')) {
      issues.push('LocalStorage usage - ensure sensitive data is not stored')
    }
    
    const severity = issues.length > 5 ? 'high' : 
                    issues.length > 2 ? 'medium' : 'low'
    
    return { issues, severity }
  }

  async analyzeQuality(ast: any): Promise<QualityAnalysis> {
    const suggestions: string[] = []
    let score = 100
    
    const visit = (node: any) => {
      switch (node.type) {
        case 'FunctionDeclaration':
        case 'ArrowFunctionExpression':
          if (node.params && node.params.length > 3) {
            suggestions.push('Consider reducing function parameters')
            score -= 5
          }
          break
        case 'BlockStatement':
          if (node.body && node.body.length > 20) {
            suggestions.push('Function body is too long, consider splitting')
            score -= 10
          }
          break
      }
      
      // Traverse children
      for (const key in node) {
        if (node[key] && typeof node[key] === 'object') {
          visit(node[key])
        }
      }
    }
    
    visit(ast)
    
    return {
      score: Math.max(0, score),
      suggestions: suggestions.filter((s, i) => suggestions.indexOf(s) === i) // Remove duplicates
    }
  }
}

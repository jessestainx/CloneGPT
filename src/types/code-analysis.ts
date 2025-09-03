export interface LanguageParser {
  parse(code: string): Promise<any>;
  detectPatterns(ast: any): Promise<string[]>;
  calculateComplexity(ast: any): number;
  analyzeSecurity(code: string): Promise<SecurityAnalysis>;
  analyzeQuality(ast: any): Promise<QualityAnalysis>;
}

export interface SecurityAnalysis {
  issues: string[];
  severity: 'low' | 'medium' | 'high';
}

export interface QualityAnalysis {
  score: number;
  suggestions: string[];
}

export interface CodeAnalysisConfig {
  language: string;
  features?: string[];
  securityLevel?: 'basic' | 'strict';
  qualityThreshold?: number;
}

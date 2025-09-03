import { LanguageParser } from '@/types/code-analysis';
import { JavaScriptParser } from './javascript-parser';
import { PHPParser } from './php-parser';

export function getLanguageParser(language: string): LanguageParser {
  switch (language.toLowerCase()) {
    case 'javascript':
    case 'typescript':
      return new JavaScriptParser();
    case 'php':
      return new PHPParser();
    default:
      throw new Error(`Unsupported language: ${language}`);
  }
}

import { formatCurrency, formatNumber, isValidUrl, slugify } from '@/lib/utils'

describe('Utils Functions', () => {
  describe('formatCurrency', () => {
    it('formats currency correctly', () => {
      expect(formatCurrency(1000)).toBe('$1,000')
      expect(formatCurrency(0)).toBe('$0')
    })
  })

  describe('formatNumber', () => {
    it('formats large numbers with suffixes', () => {
      expect(formatNumber(1000)).toBe('1.0k')
      expect(formatNumber(1000000)).toBe('1.0M')
      expect(formatNumber(500)).toBe('500')
    })
  })

  describe('isValidUrl', () => {
    it('validates URLs correctly', () => {
      expect(isValidUrl('https://example.com')).toBe(true)
      expect(isValidUrl('http://test.org')).toBe(true)
      expect(isValidUrl('invalid-url')).toBe(false)
      expect(isValidUrl('')).toBe(false)
    })
  })

  describe('slugify', () => {
    it('converts text to slug format', () => {
      expect(slugify('Hello World')).toBe('hello-world')
      expect(slugify('Test@#$%^&*()')).toBe('test')
      expect(slugify('  Multiple   Spaces  ')).toBe('multiple-spaces')
    })
  })
})
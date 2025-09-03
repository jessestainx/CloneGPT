import { z } from 'zod'

export const urlSchema = z.string().url('Please enter a valid URL')

export const analysisSchema = z.object({
  url: urlSchema,
  options: z.object({
    depth: z.enum(['shallow', 'medium', 'deep']).default('medium'),
    includeCode: z.boolean().default(false),
    includeFinancials: z.boolean().default(true)
  }).optional()
})

export const subscriptionSchema = z.object({
  planId: z.enum(['explorer', 'founder', 'agency', 'enterprise']),
  isAnnual: z.boolean().default(false)
})

export const userSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Please enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters')
})

export function validateUrl(url: string): boolean {
  try {
    new URL(url)
    return true
  } catch {
    return false
  }
}

export function sanitizeInput(input: string): string {
  return input.trim().replace(/[<>]/g, '')
}

export function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace('www.', '')
  } catch {
    return url
  }
}
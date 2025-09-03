import { POST } from '@/app/api/analyze/route'
import { NextRequest } from 'next/server'

// Mock dependencies
jest.mock('@/lib/analyzer')
jest.mock('@/lib/integrations/database')
jest.mock('@/lib/integrations/analytics')

describe('/api/analyze', () => {
  it('returns 400 for missing URL', async () => {
    const request = new NextRequest('http://localhost:3000/api/analyze', {
      method: 'POST',
      body: JSON.stringify({})
    })

    const response = await POST(request)
    const data = await response.json()

    expect(response.status).toBe(400)
    expect(data.error).toBe('URL is required')
  })

  it('returns 400 for invalid URL', async () => {
    const request = new NextRequest('http://localhost:3000/api/analyze', {
      method: 'POST',
      body: JSON.stringify({ url: 'invalid-url' })
    })

    const response = await POST(request)
    const data = await response.json()

    expect(response.status).toBe(400)
    expect(data.error).toBe('Invalid URL format')
  })

  it('processes valid URL successfully', async () => {
    const mockAnalyzer = require('@/lib/analyzer')
    mockAnalyzer.analyzeApp.mockResolvedValue({
      score: 8.5,
      category: 'productivity',
      title: 'Test App'
    })

    const request = new NextRequest('http://localhost:3000/api/analyze', {
      method: 'POST',
      body: JSON.stringify({ url: 'https://example.com' })
    })

    const response = await POST(request)
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data.score).toBeGreaterThanOrEqual(7)
    expect(data.score).toBeLessThanOrEqual(9)
    expect(data.url).toBe('https://example.com')
  })
})
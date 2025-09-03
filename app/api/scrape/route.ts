import { NextRequest, NextResponse } from 'next/server'
import { getWebScraper } from '@/lib/web-scraper'
import { logger } from '@/lib/logger'
import { getCurrentUser } from '@/lib/auth'
import { z } from 'zod'

const scrapeRequestSchema = z.object({
  url: z.string().url('Invalid URL format'),
  options: z.object({
    includeScreenshots: z.boolean().default(true),
    includePricing: z.boolean().default(true),
    includeMetadata: z.boolean().default(true),
    includePerformance: z.boolean().default(false),
    timeout: z.number().min(5000).max(60000).default(30000)
  }).optional().default({})
})

export async function POST(request: NextRequest) {
  try {
    // Parse and validate request body
    const body = await request.json()
    const { url, options } = scrapeRequestSchema.parse(body)

    logger.info('Web scraping request received', { url, options })

    // Optional: Check if user is authenticated for rate limiting
    const user = await getCurrentUser()
    if (!user) {
      logger.warn('Unauthenticated scraping request', { url })
      // You might want to implement rate limiting for unauthenticated users
    }

    // Get web scraper instance
    const webScraper = getWebScraper()
    
    // Perform web scraping
    const scrapedData = await webScraper.scrapeApp(url)

    // Filter data based on options
    const filteredData = {
      title: scrapedData.title,
      description: scrapedData.description,
      features: scrapedData.features,
      technologies: scrapedData.technologies,
      ...(options.includePricing && { pricing: scrapedData.pricing }),
      ...(options.includeScreenshots && { screenshots: scrapedData.screenshots }),
      ...(options.includeMetadata && { metadata: scrapedData.metadata }),
      ...(options.includePerformance && { performance: scrapedData.performance })
    }

    logger.info('Web scraping completed successfully', { 
      url, 
      title: scrapedData.title,
      featuresCount: scrapedData.features.length,
      technologiesCount: scrapedData.technologies.length
    })

    return NextResponse.json({
      success: true,
      data: filteredData,
      scrapedAt: new Date().toISOString()
    })

  } catch (error) {
    if (error instanceof z.ZodError) {
      logger.warn('Invalid scraping request', { error: error.errors })
      return NextResponse.json(
        { 
          success: false,
          error: 'Invalid request format',
          details: error.errors
        },
        { status: 400 }
      )
    }

    logger.error('Web scraping failed', { error })
    return NextResponse.json(
      { 
        success: false,
        error: 'Web scraping failed. Please try again.'
      },
      { status: 500 }
    )
  }
}

// GET endpoint to retrieve scraping capabilities/info
export async function GET() {
  return NextResponse.json({
    capabilities: {
      supportedFeatures: [
        'title_extraction',
        'description_extraction', 
        'feature_detection',
        'technology_detection',
        'pricing_extraction',
        'screenshot_capture',
        'metadata_extraction',
        'performance_metrics'
      ],
      maxTimeout: 60000,
      defaultTimeout: 30000,
      supportedFormats: ['html', 'spa', 'react', 'vue', 'angular']
    },
    usage: {
      endpoint: '/api/scrape',
      method: 'POST',
      requiredFields: ['url'],
      optionalFields: {
        options: {
          includeScreenshots: 'boolean (default: true)',
          includePricing: 'boolean (default: true)', 
          includeMetadata: 'boolean (default: true)',
          includePerformance: 'boolean (default: false)',
          timeout: 'number (5000-60000ms, default: 30000)'
        }
      }
    },
    examples: {
      basicScraping: {
        url: 'https://example.com',
        options: {
          includeScreenshots: true,
          includePricing: true
        }
      },
      fastScraping: {
        url: 'https://example.com',
        options: {
          includeScreenshots: false,
          includeMetadata: false,
          includePerformance: false,
          timeout: 10000
        }
      }
    }
  })
}
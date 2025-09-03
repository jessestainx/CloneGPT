import { NextRequest, NextResponse } from 'next/server'
import { i18n } from '@/lib/internationalization'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const action = searchParams.get('action')
    const locale = searchParams.get('locale')

    switch (action) {
      case 'locales':
        return NextResponse.json({
          locales: i18n.getAvailableLocales(),
          current: i18n.getCurrentLocale()
        })

      case 'translations':
        if (!locale) {
          return NextResponse.json({ error: 'Locale required' }, { status: 400 })
        }
        
        const translations = {
          common: {
            analyze: i18n.t('common.analyze'),
            generate: i18n.t('common.generate'),
            deploy: i18n.t('common.deploy'),
            dashboard: i18n.t('common.dashboard'),
            pricing: i18n.t('common.pricing')
          },
          hero: {
            title: i18n.t('hero.title'),
            subtitle: i18n.t('hero.subtitle'),
            cta: i18n.t('hero.cta')
          }
        }

        return NextResponse.json({ translations })

      case 'detect':
        const detectedLocale = i18n.detectBrowserLocale()
        return NextResponse.json({ locale: detectedLocale })

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }
  } catch (error) {
    console.error('i18n API error:', error)
    return NextResponse.json({ error: 'i18n API failed' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const { action, locale } = await request.json()

    switch (action) {
      case 'set_locale':
        if (!locale) {
          return NextResponse.json({ error: 'Locale required' }, { status: 400 })
        }
        
        i18n.setLocale(locale)
        return NextResponse.json({ success: true, locale })

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }
  } catch (error) {
    console.error('i18n API error:', error)
    return NextResponse.json({ error: 'i18n API failed' }, { status: 500 })
  }
}
interface Translation {
  [key: string]: string | Translation
}

interface Locale {
  code: string
  name: string
  flag: string
  currency: string
  dateFormat: string
}

export class InternationalizationService {
  private translations: Record<string, Translation> = {
    en: {
      common: {
        analyze: 'Analyze',
        generate: 'Generate Code',
        deploy: 'Deploy',
        dashboard: 'Dashboard',
        pricing: 'Pricing'
      },
      hero: {
        title: 'Turn any app into a $35k/month opportunity',
        subtitle: 'AI-powered app analysis and MVP generation in minutes',
        cta: 'Start Analyzing'
      },
      analysis: {
        score: 'Clone Score',
        painPoints: 'Pain Points',
        opportunities: 'Opportunities',
        strategy: 'Clone Strategy'
      }
    },
    es: {
      common: {
        analyze: 'Analizar',
        generate: 'Generar Código',
        deploy: 'Desplegar',
        dashboard: 'Panel',
        pricing: 'Precios'
      },
      hero: {
        title: 'Convierte cualquier app en una oportunidad de $35k/mes',
        subtitle: 'Análisis de apps con IA y generación de MVP en minutos',
        cta: 'Comenzar Análisis'
      },
      analysis: {
        score: 'Puntuación de Clonación',
        painPoints: 'Puntos de Dolor',
        opportunities: 'Oportunidades',
        strategy: 'Estrategia de Clonación'
      }
    },
    pt: {
      common: {
        analyze: 'Analisar',
        generate: 'Gerar Código',
        deploy: 'Implantar',
        dashboard: 'Painel',
        pricing: 'Preços'
      },
      hero: {
        title: 'Transforme qualquer app em uma oportunidade de $35k/mês',
        subtitle: 'Análise de apps com IA e geração de MVP em minutos',
        cta: 'Começar Análise'
      },
      analysis: {
        score: 'Pontuação de Clone',
        painPoints: 'Pontos de Dor',
        opportunities: 'Oportunidades',
        strategy: 'Estratégia de Clone'
      }
    },
    fr: {
      common: {
        analyze: 'Analyser',
        generate: 'Générer le Code',
        deploy: 'Déployer',
        dashboard: 'Tableau de Bord',
        pricing: 'Tarifs'
      },
      hero: {
        title: 'Transformez n\'importe quelle app en opportunité de $35k/mois',
        subtitle: 'Analyse d\'apps par IA et génération de MVP en minutes',
        cta: 'Commencer l\'Analyse'
      },
      analysis: {
        score: 'Score de Clone',
        painPoints: 'Points de Douleur',
        opportunities: 'Opportunités',
        strategy: 'Stratégie de Clone'
      }
    }
  }

  private locales: Locale[] = [
    { code: 'en', name: 'English', flag: '🇺🇸', currency: 'USD', dateFormat: 'MM/DD/YYYY' },
    { code: 'es', name: 'Español', flag: '🇪🇸', currency: 'EUR', dateFormat: 'DD/MM/YYYY' },
    { code: 'pt', name: 'Português', flag: '🇧🇷', currency: 'BRL', dateFormat: 'DD/MM/YYYY' },
    { code: 'fr', name: 'Français', flag: '🇫🇷', currency: 'EUR', dateFormat: 'DD/MM/YYYY' }
  ]

  private currentLocale = 'en'

  setLocale(locale: string) {
    if (this.translations[locale]) {
      this.currentLocale = locale
      if (typeof window !== 'undefined') {
        localStorage.setItem('locale', locale)
      }
    }
  }

  getLocale(): string {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('locale') || this.currentLocale
    }
    return this.currentLocale
  }

  t(key: string, params?: Record<string, string>): string {
    const keys = key.split('.')
    let value: any = this.translations[this.getLocale()]

    for (const k of keys) {
      value = value?.[k]
    }

    if (typeof value !== 'string') {
      return key // Return key if translation not found
    }

    if (params) {
      return this.interpolate(value, params)
    }

    return value
  }

  getAvailableLocales(): Locale[] {
    return this.locales
  }

  getCurrentLocale(): Locale {
    return this.locales.find(l => l.code === this.getLocale()) || this.locales[0]
  }

  formatCurrency(amount: number, locale?: string): string {
    const currentLocale = locale || this.getLocale()
    const localeData = this.locales.find(l => l.code === currentLocale)
    
    return new Intl.NumberFormat(currentLocale, {
      style: 'currency',
      currency: localeData?.currency || 'USD'
    }).format(amount)
  }

  formatDate(date: Date, locale?: string): string {
    const currentLocale = locale || this.getLocale()
    return new Intl.DateTimeFormat(currentLocale).format(date)
  }

  detectBrowserLocale(): string {
    if (typeof window === 'undefined') return 'en'
    
    const browserLang = navigator.language.split('-')[0]
    return this.translations[browserLang] ? browserLang : 'en'
  }

  private interpolate(template: string, params: Record<string, string>): string {
    return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      return params[key] || match
    })
  }
}

export const i18n = new InternationalizationService()
'use client'

import { useState, useEffect } from 'react'
import { Globe } from 'lucide-react'
import { i18n } from '@/lib/internationalization'

export default function LanguageSelector() {
  const [currentLocale, setCurrentLocale] = useState('en')
  const [isOpen, setIsOpen] = useState(false)
  const [locales, setLocales] = useState<any[]>([])

  useEffect(() => {
    fetchLocales()
    setCurrentLocale(i18n.getLocale())
  }, [])

  const fetchLocales = async () => {
    try {
      const response = await fetch('/api/i18n?action=locales')
      const data = await response.json()
      setLocales(data.locales || [])
    } catch (error) {
      console.error('Failed to fetch locales:', error)
      setLocales([
        { code: 'en', name: 'English', flag: '🇺🇸' },
        { code: 'es', name: 'Español', flag: '🇪🇸' },
        { code: 'pt', name: 'Português', flag: '🇧🇷' },
        { code: 'fr', name: 'Français', flag: '🇫🇷' }
      ])
    }
  }

  const handleLocaleChange = async (locale: string) => {
    try {
      await fetch('/api/i18n', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'set_locale', locale })
      })

      i18n.setLocale(locale)
      setCurrentLocale(locale)
      setIsOpen(false)
      
      // Reload page to apply translations
      window.location.reload()
    } catch (error) {
      console.error('Failed to change locale:', error)
    }
  }

  const currentLocaleData = locales.find(l => l.code === currentLocale) || locales[0]

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center space-x-2 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors"
      >
        <Globe className="h-4 w-4 text-gray-600" />
        {currentLocaleData && (
          <>
            <span className="text-lg">{currentLocaleData.flag}</span>
            <span className="text-sm font-medium text-gray-700 hidden sm:block">
              {currentLocaleData.name}
            </span>
          </>
        )}
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-10"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 z-20">
            <div className="py-2">
              {locales.map((locale) => (
                <button
                  key={locale.code}
                  onClick={() => handleLocaleChange(locale.code)}
                  className={`w-full flex items-center space-x-3 px-4 py-2 text-left hover:bg-gray-50 transition-colors ${
                    currentLocale === locale.code ? 'bg-indigo-50 text-indigo-700' : 'text-gray-700'
                  }`}
                >
                  <span className="text-lg">{locale.flag}</span>
                  <span className="font-medium">{locale.name}</span>
                  {currentLocale === locale.code && (
                    <span className="ml-auto text-indigo-600">✓</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
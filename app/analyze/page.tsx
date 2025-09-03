'use client'

import { useState, useEffect } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { TrendingUp, Clock, DollarSign, Code, Rocket } from 'lucide-react'
import LoadingSpinner from '@/components/LoadingSpinner'
import { AnalysisCard } from '@/components/analysis/AnalysisCard'
import type { AppAnalysis } from '@/types/analysis'
import type { CloneConfig } from '@/lib/clone-service'

export default function AnalyzePage() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const url = searchParams.get('url')
  const id = searchParams.get('id')
  
  const [analysis, setAnalysis] = useState<AppAnalysis | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>('')

  useEffect(() => {
    let timeoutId: NodeJS.Timeout

    const run = async () => {
      if (!url && !id) {
        setLoading(false)
        return
      }

      timeoutId = setTimeout(() => {
        setError('A análise está demorando mais que o esperado. Tente novamente.')
        setLoading(false)
      }, 30000)

      if (url) {
        await fetchAnalysisFromUrl(url)
      } else if (id) {
        await fetchAnalysisById(id)
      }
    }

    run()
    return () => clearTimeout(timeoutId)
  }, [url, id])

  const fetchAnalysisFromUrl = async (targetUrl: string) => {
    try {
      setLoading(true)
      setError('')

      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url: targetUrl }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.message || 'Analysis failed')
      }

      const result = await response.json()
      setAnalysis(result)
    } catch (error: any) {
      setError(error.message || 'Failed to analyze URL')
    } finally {
      setLoading(false)
    }
  }

  const fetchAnalysisById = async (analysisId: string) => {
    try {
      setLoading(true)
      setError('')

      const response = await fetch(`/api/analyze/${analysisId}`)
      
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.message || 'Failed to fetch analysis')
      }

      const result = await response.json()
      setAnalysis(result)
    } catch (error: any) {
      setError(error.message || 'Failed to fetch analysis')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return <LoadingSpinner message="Analyzing app..." />
  }

  if (error && !analysis) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white rounded-lg shadow p-8 text-center max-w-lg">
          <h2 className="text-xl font-semibold mb-2">Error</h2>
          <p className="text-gray-600 mb-6">{error}</p>
          <button
            onClick={() => router.push('/')}
            className="bg-indigo-600 text-white px-4 py-2 rounded hover:bg-indigo-700"
          >
            Try Again
          </button>
        </div>
      </div>
    )
  }

  if (!analysis) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white rounded-lg shadow p-8 text-center max-w-lg">
          <h2 className="text-xl font-semibold mb-2">Informe uma URL para analisar</h2>
          <p className="text-gray-600 mb-6">A página foi aberta sem parâmetros. Volte e insira uma URL para continuar.</p>
          <button
            onClick={() => router.push('/')}
            className="bg-indigo-600 text-white px-4 py-2 rounded hover:bg-indigo-700"
          >
            Voltar
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="bg-white rounded-lg shadow-lg p-8 mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 mb-1">{analysis.title}</h1>
              <p className="text-gray-600">{analysis.url}</p>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold text-indigo-600">{analysis.score}/10</div>
              <div className="text-sm text-gray-500">Opportunity Score</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center mb-4">
              <TrendingUp className="h-5 w-5 text-green-600 mr-2" />
              <h3 className="font-semibold">Opportunities</h3>
            </div>
            <ul className="list-disc list-inside text-gray-700 space-y-1">
              {analysis.opportunities?.map((item: string, i: number) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center mb-4">
              <Clock className="h-5 w-5 text-indigo-600 mr-2" />
              <h3 className="font-semibold">Time to Market</h3>
            </div>
            <p className="text-gray-700">{analysis.timeToMarket}</p>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center mb-4">
              <DollarSign className="h-5 w-5 text-emerald-600 mr-2" />
              <h3 className="font-semibold">Financials</h3>
            </div>
            <ul className="text-gray-700 space-y-1">
              <li>Dev Cost: {analysis.financialProjections?.developmentCost || '-'} </li>
              <li>MRR: {analysis.financialProjections?.monthlyRevenue || '-'}</li>
              <li>Break-even: {analysis.financialProjections?.breakEven || '-'}</li>
            </ul>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center mb-4">
              <Code className="h-5 w-5 text-purple-600 mr-2" />
              <h3 className="font-semibold">Tech Stack</h3>
            </div>
            <ul className="text-gray-700 space-y-1">
              <li>Frontend: {analysis.techStack?.frontend}</li>
              <li>Backend: {analysis.techStack?.backend}</li>
              <li>Database: {analysis.techStack?.database}</li>
            </ul>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center mb-4">
              <Rocket className="h-5 w-5 text-rose-600 mr-2" />
              <h3 className="font-semibold">Clone Strategy</h3>
            </div>
            <p className="text-gray-700">{analysis.cloneStrategy?.positioning || analysis.cloneStrategy?.description}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
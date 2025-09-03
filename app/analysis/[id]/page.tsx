'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import { TrendingUp, Clock, DollarSign, Code, Rocket, ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import LoadingSpinner from '@/components/LoadingSpinner'

export default function AnalysisDetailPage() {
  const params = useParams()
  const id = params.id as string
  
  const [analysis, setAnalysis] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchAnalysis()
  }, [id])

  const fetchAnalysis = async () => {
    try {
      const mockAnalysis = {
        id,
        url: 'https://calendly.com',
        title: 'Calendly',
        score: 8.6,
        category: 'scheduling',
        painPoints: [
          'Too expensive for freelancers ($8-12/month)',
          'Complex setup process (30+ minutes)',
          'Too many features most users don\'t need'
        ],
        opportunities: [
          'Simpler pricing model ($5/month)',
          'Faster setup (2-minute onboarding)',
          'Focus on core scheduling features'
        ],
        cloneStrategy: {
          name: 'SimpleScheduler',
          positioning: 'Scheduling in 2 clicks - 50% cheaper than Calendly',
          pricing: '$5/month vs Calendly\'s $12/month'
        },
        marketSize: '$2.3B',
        timeToMarket: '6-8 weeks',
        financialProjections: {
          developmentCost: '$15k-25k',
          monthlyRevenue: '$8k-15k MRR by month 6',
          breakEven: '4-6 months',
          roi: '300-500% in first year'
        },
        techStack: {
          frontend: 'Next.js + TypeScript + Tailwind',
          backend: 'Next.js API + Prisma',
          database: 'PostgreSQL'
        }
      }
      
      setAnalysis(mockAnalysis)
    } catch (error) {
      console.error('Failed to fetch analysis:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return <LoadingSpinner message="Loading analysis..." />
  }

  if (!analysis) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Analysis not found</h1>
          <Link href="/dashboard" className="text-indigo-600 hover:text-indigo-800">
            Back to Dashboard
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-6">
          <Link 
            href="/dashboard"
            className="inline-flex items-center text-indigo-600 hover:text-indigo-800 mb-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Link>
        </div>

        <div className="bg-white rounded-lg shadow-lg p-8 mb-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{analysis.cloneStrategy.name}</h1>
              <p className="text-gray-600">{analysis.url}</p>
              <p className="text-lg text-gray-700 mt-2">{analysis.cloneStrategy.positioning}</p>
            </div>
            <div className="text-right">
              <div className="text-6xl font-bold text-green-600">{analysis.score}/10</div>
              <p className="text-sm font-medium text-gray-600">HIGH OPPORTUNITY</p>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="text-center p-4 bg-blue-50 rounded-lg">
              <TrendingUp className="h-8 w-8 text-blue-600 mx-auto mb-2" />
              <p className="text-sm text-gray-600">Market Size</p>
              <p className="font-bold text-lg">{analysis.marketSize}</p>
            </div>
            <div className="text-center p-4 bg-green-50 rounded-lg">
              <Clock className="h-8 w-8 text-green-600 mx-auto mb-2" />
              <p className="text-sm text-gray-600">Time to Market</p>
              <p className="font-bold text-lg">{analysis.timeToMarket}</p>
            </div>
            <div className="text-center p-4 bg-purple-50 rounded-lg">
              <DollarSign className="h-8 w-8 text-purple-600 mx-auto mb-2" />
              <p className="text-sm text-gray-600">Revenue Potential</p>
              <p className="font-bold text-lg">{analysis.financialProjections.monthlyRevenue}</p>
            </div>
            <div className="text-center p-4 bg-orange-50 rounded-lg">
              <Rocket className="h-8 w-8 text-orange-600 mx-auto mb-2" />
              <p className="text-sm text-gray-600">ROI</p>
              <p className="font-bold text-lg">{analysis.financialProjections.roi}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          <div className="bg-white rounded-lg shadow-lg p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">😤 Pain Points</h2>
            <ul className="space-y-3">
              {analysis.painPoints.map((point: string, index: number) => (
                <li key={index} className="flex items-start space-x-3">
                  <span className="text-red-500 font-bold">•</span>
                  <span className="text-gray-700">{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white rounded-lg shadow-lg p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">💡 Opportunities</h2>
            <ul className="space-y-3">
              {analysis.opportunities.map((opp: string, index: number) => (
                <li key={index} className="flex items-start space-x-3">
                  <span className="text-green-500 font-bold">•</span>
                  <span className="text-gray-700">{opp}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white rounded-lg shadow-lg p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">💰 Financial Projections</h2>
            <div className="space-y-4">
              <div className="flex justify-between">
                <span className="text-gray-600">Development Cost:</span>
                <span className="font-medium">{analysis.financialProjections.developmentCost}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Monthly Revenue:</span>
                <span className="font-medium">{analysis.financialProjections.monthlyRevenue}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Break Even:</span>
                <span className="font-medium">{analysis.financialProjections.breakEven}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">ROI:</span>
                <span className="font-medium text-green-600">{analysis.financialProjections.roi}</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-lg p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">🛠️ Tech Stack</h2>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-600">Frontend:</span>
                <span className="font-medium">{analysis.techStack.frontend}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Backend:</span>
                <span className="font-medium">{analysis.techStack.backend}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Database:</span>
                <span className="font-medium">{analysis.techStack.database}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-lg p-8 text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Ready to Build {analysis.cloneStrategy.name}?</h2>
          <p className="text-gray-600 mb-6">
            Generate production-ready MVP code and launch your clone in {analysis.timeToMarket}.
          </p>
          <div className="space-x-4">
            <button className="bg-indigo-600 text-white px-8 py-3 rounded-lg hover:bg-indigo-700 inline-flex items-center space-x-2">
              <Code className="h-5 w-5" />
              <span>Generate MVP Code</span>
            </button>
            <button className="bg-green-600 text-white px-8 py-3 rounded-lg hover:bg-green-700 inline-flex items-center space-x-2">
              <Rocket className="h-5 w-5" />
              <span>Deploy to Vercel</span>
            </button>
            <button className="bg-gray-200 text-gray-900 px-8 py-3 rounded-lg hover:bg-gray-300">
              Download Report
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
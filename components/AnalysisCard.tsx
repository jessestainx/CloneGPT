import { Clock, TrendingUp } from 'lucide-react'

interface AnalysisCardProps {
  analysis: {
    id: string
    url: string
    title?: string
    score: number
    category: string
    createdAt: string
    cloneStrategy?: { name: string }
  }
  onClick: () => void
}

export default function AnalysisCard({ analysis, onClick }: AnalysisCardProps) {
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    })
  }

  const getScoreColor = (score: number) => {
    if (score >= 8) return 'text-green-600 bg-green-100'
    if (score >= 6) return 'text-yellow-600 bg-yellow-100'
    return 'text-red-600 bg-red-100'
  }

  return (
    <div
      onClick={onClick}
      className="border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow cursor-pointer"
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            {analysis.title || analysis.url}
          </h3>
          <p className="text-sm text-gray-600 mb-3">{analysis.url}</p>
          
          <div className="flex items-center space-x-4 text-sm text-gray-500">
            <div className="flex items-center">
              <Clock className="h-4 w-4 mr-1" />
              {formatDate(analysis.createdAt)}
            </div>
            <div className="capitalize">
              {analysis.category}
            </div>
            {analysis.cloneStrategy?.name && (
              <div>
                Clone: {analysis.cloneStrategy.name}
              </div>
            )}
          </div>
        </div>
        
        <div className="flex items-center ml-4">
          <div className={`px-3 py-1 rounded-full text-sm font-medium ${getScoreColor(analysis.score)}`}>
            <div className="flex items-center">
              <TrendingUp className="h-4 w-4 mr-1" />
              {analysis.score}/10
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
import AnalyticsDashboard from '@/components/AnalyticsDashboard'

export default function AdminAnalyticsPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Analytics Dashboard</h1>
          <p className="text-gray-600 mt-2">
            Comprehensive analytics and insights for CloneGPT
          </p>
        </div>
        
        <AnalyticsDashboard />
      </div>
    </div>
  )
}
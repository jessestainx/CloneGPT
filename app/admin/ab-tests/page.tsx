import ABTestManager from '@/components/ABTestManager'

export default function ABTestsPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">A/B Testing</h1>
          <p className="text-gray-600 mt-2">
            Manage and monitor A/B tests to optimize conversion rates
          </p>
        </div>
        
        <ABTestManager />
      </div>
    </div>
  )
}
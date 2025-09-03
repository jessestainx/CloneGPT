interface LoadingSpinnerProps {
  message?: string
  subMessage?: string
  progress?: number
}

export default function LoadingSpinner({ message = "Analyzing...", subMessage, progress }: LoadingSpinnerProps) {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center max-w-md">
        <div className="relative mb-6">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-indigo-600 mx-auto"></div>
          {progress && (
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-sm font-medium text-indigo-600">{progress}%</span>
            </div>
          )}
        </div>
        
        <h2 className="text-2xl font-semibold text-gray-900 mb-2">{message}</h2>
        
        {subMessage && (
          <p className="text-lg text-gray-600 mb-4">{subMessage}</p>
        )}
        
        <div className="space-y-2 text-sm text-gray-600">
          <p>🔍 Scraping website content...</p>
          <p>🧠 AI analyzing features & pricing...</p>
          <p>📊 Researching market opportunities...</p>
          <p>💡 Generating clone strategy...</p>
          <p>📈 Calculating financial projections...</p>
        </div>
        
        <div className="mt-6 bg-gray-200 rounded-full h-2">
          <div 
            className="bg-indigo-600 h-2 rounded-full transition-all duration-500"
            style={{ width: `${progress || 0}%` }}
          ></div>
        </div>
        
        <p className="text-xs text-gray-500 mt-4">
          This may take 30-60 seconds for complete analysis
        </p>
      </div>
    </div>
  )
}
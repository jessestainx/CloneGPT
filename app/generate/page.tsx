'use client'

import { useState, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import { Code, Rocket, Github, Download } from 'lucide-react'
import CodePreview from '@/components/CodePreview'
import DeployButton from '@/components/DeployButton'
import LoadingSpinner from '@/components/LoadingSpinner'

export default function GeneratePage() {
  const searchParams = useSearchParams()
  const analysisId = searchParams.get('analysisId')
  
  const [generating, setGenerating] = useState(false)
  const [generated, setGenerated] = useState(false)
  const [generatedCode, setGeneratedCode] = useState<any>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (analysisId) {
      generateCode()
    }
  }, [analysisId])

  const generateCode = async () => {
    if (!analysisId) return

    setGenerating(true)
    setError('')

    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ analysisId })
      })

      const data = await response.json()

      if (response.ok) {
        setGeneratedCode(data)
        setGenerated(true)
      } else {
        setError(data.error || 'Code generation failed')
      }
    } catch (error) {
      console.error('Generation error:', error)
      setError('Failed to generate code')
    } finally {
      setGenerating(false)
    }
  }

  if (generating) {
    return (
      <LoadingSpinner 
        message="Generating your MVP code..."
        subMessage="This may take 30-60 seconds"
      />
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8 text-center">
          <div className="bg-red-100 rounded-full p-4 w-16 h-16 mx-auto mb-6 flex items-center justify-center">
            <Code className="h-8 w-8 text-red-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Generation Failed</h1>
          <p className="text-gray-600 mb-6">{error}</p>
          <button
            onClick={generateCode}
            className="bg-indigo-600 text-white px-6 py-3 rounded-lg hover:bg-indigo-700"
          >
            Try Again
          </button>
        </div>
      </div>
    )
  }

  if (!generated || !generatedCode) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8 text-center">
          <div className="bg-indigo-100 rounded-full p-4 w-16 h-16 mx-auto mb-6 flex items-center justify-center">
            <Code className="h-8 w-8 text-indigo-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Generate MVP Code</h1>
          <p className="text-gray-600 mb-6">
            Ready to generate production-ready code for your app clone?
          </p>
          <button
            onClick={generateCode}
            className="bg-indigo-600 text-white px-6 py-3 rounded-lg hover:bg-indigo-700"
          >
            Generate Code
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            🎉 {generatedCode.projectName} is Ready!
          </h1>
          <p className="text-xl text-gray-600">
            Your production-ready MVP has been generated with {generatedCode.files?.length} files
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6 text-center">
            <Code className="h-8 w-8 text-indigo-600 mx-auto mb-2" />
            <div className="text-2xl font-bold text-gray-900">{generatedCode.files?.length || 0}</div>
            <div className="text-sm text-gray-600">Files Generated</div>
          </div>
          <div className="bg-white rounded-lg shadow p-6 text-center">
            <Rocket className="h-8 w-8 text-green-600 mx-auto mb-2" />
            <div className="text-2xl font-bold text-gray-900">2-5 min</div>
            <div className="text-sm text-gray-600">Setup Time</div>
          </div>
          <div className="bg-white rounded-lg shadow p-6 text-center">
            <Github className="h-8 w-8 text-gray-800 mx-auto mb-2" />
            <div className="text-2xl font-bold text-gray-900">Ready</div>
            <div className="text-sm text-gray-600">For GitHub</div>
          </div>
          <div className="bg-white rounded-lg shadow p-6 text-center">
            <Download className="h-8 w-8 text-blue-600 mx-auto mb-2" />
            <div className="text-2xl font-bold text-gray-900">100%</div>
            <div className="text-sm text-gray-600">Complete</div>
          </div>
        </div>

        {/* Code Preview */}
        <div className="mb-8">
          <CodePreview 
            files={generatedCode.files || []}
            projectName={generatedCode.projectName}
          />
        </div>

        {/* Tech Stack */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">🛠️ Tech Stack</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {generatedCode.techStack?.map((tech: string, index: number) => (
              <div key={index} className="bg-gray-50 rounded-lg p-3 text-center">
                <div className="font-medium text-gray-900">{tech}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Setup Instructions */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">🚀 Setup Instructions</h2>
          <ol className="list-decimal list-inside space-y-2 text-gray-700">
            {generatedCode.setupInstructions?.map((instruction: string, index: number) => (
              <li key={index}>{instruction}</li>
            ))}
          </ol>
        </div>

        {/* Deploy Section */}
        <div className="bg-white rounded-lg shadow-lg p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">🌐 Deploy to Production</h2>
          <p className="text-gray-600 mb-6">
            Deploy your {generatedCode.projectName} to production with one click. 
            We'll create a GitHub repository and deploy to Vercel automatically.
          </p>
          
          <DeployButton 
            analysisId={analysisId!}
            projectName={generatedCode.projectName}
          />
        </div>
      </div>
    </div>
  )
}
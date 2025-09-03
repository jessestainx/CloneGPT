'use client'

import { useState } from 'react'
import { X, Rocket, Github, Globe, CheckCircle } from 'lucide-react'
import toast from 'react-hot-toast'

interface DeployModalProps {
  isOpen: boolean
  onClose: () => void
  analysisId: string
  cloneName: string
}

export default function DeployModal({ isOpen, onClose, analysisId, cloneName }: DeployModalProps) {
  const [projectName, setProjectName] = useState(cloneName.toLowerCase().replace(/\s+/g, '-'))
  const [deploying, setDeploying] = useState(false)
  const [deployResult, setDeployResult] = useState<any>(null)

  if (!isOpen) return null

  const handleDeploy = async () => {
    setDeploying(true)
    try {
      const response = await fetch('/api/deploy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ analysisId, projectName })
      })

      const result = await response.json()
      
      if (result.success) {
        setDeployResult(result)
        toast.success('Deployment successful!')
      } else {
        throw new Error(result.error)
      }
    } catch (error) {
      toast.error('Deployment failed')
      console.error('Deploy error:', error)
    } finally {
      setDeploying(false)
    }
  }

  if (deployResult) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg p-8 max-w-md w-full mx-4">
          <div className="text-center">
            <div className="bg-green-100 rounded-full p-4 w-16 h-16 mx-auto mb-4 flex items-center justify-center">
              <CheckCircle className="h-8 w-8 text-green-600" />
            </div>
            <h3 className="text-xl font-semibold mb-4">Deployment Successful! 🎉</h3>
            
            <div className="space-y-4">
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center space-x-2 mb-2">
                  <Globe className="h-4 w-4 text-blue-600" />
                  <span className="font-medium">Live URL</span>
                </div>
                <a 
                  href={deployResult.url} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:text-blue-800 text-sm break-all"
                >
                  {deployResult.url}
                </a>
              </div>

              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center space-x-2 mb-2">
                  <Github className="h-4 w-4 text-gray-700" />
                  <span className="font-medium">Repository</span>
                </div>
                <a 
                  href={deployResult.repoUrl} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:text-blue-800 text-sm break-all"
                >
                  {deployResult.repoUrl}
                </a>
              </div>
            </div>

            <div className="mt-6 space-y-2">
              <button
                onClick={() => window.open(deployResult.url, '_blank')}
                className="w-full bg-indigo-600 text-white py-2 px-4 rounded-lg hover:bg-indigo-700"
              >
                View Live Site
              </button>
              <button
                onClick={onClose}
                className="w-full bg-gray-200 text-gray-900 py-2 px-4 rounded-lg hover:bg-gray-300"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-8 max-w-md w-full mx-4">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-semibold">Deploy to Production</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="text-center mb-6">
          <div className="bg-blue-100 rounded-full p-4 w-16 h-16 mx-auto mb-4 flex items-center justify-center">
            <Rocket className="h-8 w-8 text-blue-600" />
          </div>
          <p className="text-gray-600">
            Deploy <strong>{cloneName}</strong> to production with automatic GitHub repository creation and Vercel hosting.
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Project Name
            </label>
            <input
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2"
              placeholder="my-awesome-clone"
            />
            <p className="text-xs text-gray-500 mt-1">
              Will be used for GitHub repo and Vercel URL
            </p>
          </div>

          <div className="bg-blue-50 rounded-lg p-4">
            <h4 className="font-medium text-blue-900 mb-2">What will be deployed:</h4>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• Complete Next.js application</li>
              <li>• GitHub repository with source code</li>
              <li>• Live Vercel deployment</li>
              <li>• Automatic CI/CD pipeline</li>
            </ul>
          </div>

          <button
            onClick={handleDeploy}
            disabled={deploying || !projectName}
            className="w-full bg-indigo-600 text-white py-3 px-4 rounded-lg hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center space-x-2"
          >
            {deploying ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                <span>Deploying...</span>
              </>
            ) : (
              <>
                <Rocket className="h-4 w-4" />
                <span>Deploy Now</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
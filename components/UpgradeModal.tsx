'use client'

import { useState } from 'react'
import { X, Crown, Zap, Star } from 'lucide-react'
import { plans } from '@/lib/integrations/stripe'

interface UpgradeModalProps {
  isOpen: boolean
  onClose: () => void
  feature: string
  requiredPlan: string
}

export default function UpgradeModal({ isOpen, onClose, feature, requiredPlan }: UpgradeModalProps) {
  const [loading, setLoading] = useState(false)

  if (!isOpen) return null

  const handleUpgrade = async (planId: string) => {
    setLoading(true)
    try {
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId })
      })
      
      const { url } = await response.json()
      window.location.href = url
    } catch (error) {
      console.error('Upgrade error:', error)
    } finally {
      setLoading(false)
    }
  }

  const getIcon = (plan: string) => {
    const icons = {
      founder: <Zap className="h-6 w-6 text-indigo-600" />,
      agency: <Crown className="h-6 w-6 text-purple-600" />,
      enterprise: <Star className="h-6 w-6 text-orange-600" />
    }
    return icons[plan as keyof typeof icons]
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-8 max-w-md w-full mx-4">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-semibold">Upgrade Required</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="text-center mb-6">
          <div className="bg-yellow-100 rounded-full p-4 w-16 h-16 mx-auto mb-4 flex items-center justify-center">
            <Crown className="h-8 w-8 text-yellow-600" />
          </div>
          <p className="text-gray-600">
            <strong>{feature}</strong> requires a {requiredPlan} plan or higher.
          </p>
        </div>

        <div className="space-y-3">
          {Object.entries(plans).filter(([key]) => key !== 'explorer').map(([key, plan]) => (
            <div key={key} className="border rounded-lg p-4 hover:border-indigo-500 transition-colors">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  {getIcon(key)}
                  <div>
                    <div className="font-semibold capitalize">{key}</div>
                    <div className="text-sm text-gray-600">${plan.price}/month</div>
                  </div>
                </div>
                <button
                  onClick={() => handleUpgrade(key)}
                  disabled={loading}
                  className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
                >
                  {loading ? 'Loading...' : 'Upgrade'}
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 text-center">
          <button
            onClick={onClose}
            className="text-gray-600 hover:text-gray-800 text-sm"
          >
            Maybe later
          </button>
        </div>
      </div>
    </div>
  )
}
'use client'

import { useState, useEffect } from 'react'
import { AlertTriangle, Shield, Lock, Eye, Clock, User, Globe } from 'lucide-react'

interface SecurityStatus {
  security: {
    locked: boolean
    lockoutExpires?: string
    failedAttempts: number
    suspiciousActivity: boolean
  }
  recovery: {
    canRequestReset: boolean
    resetRequestsRemaining: number
    nextResetAvailable?: string
    emailVerified: boolean
  }
}

interface SecurityEvent {
  id: string
  action: string
  timestamp: string
  ipAddress?: string
  userAgent?: string
  metadata?: any
}

interface SecurityMonitorProps {
  email?: string
  showEvents?: boolean
  className?: string
}

export default function SecurityMonitor({ 
  email, 
  showEvents = false, 
  className = '' 
}: SecurityMonitorProps) {
  const [status, setStatus] = useState<SecurityStatus | null>(null)
  const [events, setEvents] = useState<SecurityEvent[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const fetchSecurityStatus = async () => {
    if (!email) return

    setLoading(true)
    setError('')

    try {
      const response = await fetch('/api/auth/security-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      })

      if (response.ok) {
        const data = await response.json()
        setStatus(data)
      } else {
        setError('Failed to fetch security status')
      }
    } catch (error) {
      setError('Network error')
    } finally {
      setLoading(false)
    }
  }

  const unlockAccount = async () => {
    if (!email) return

    try {
      const response = await fetch(`/api/auth/security-status?email=${encodeURIComponent(email)}&action=unlock`, {
        method: 'DELETE'
      })

      if (response.ok) {
        await fetchSecurityStatus()
      } else {
        setError('Failed to unlock account')
      }
    } catch (error) {
      setError('Network error')
    }
  }

  useEffect(() => {
    if (email) {
      fetchSecurityStatus()
    }
  }, [email])

  if (!email) {
    return (
      <div className={`p-4 bg-gray-50 rounded-lg ${className}`}>
        <p className="text-gray-500 text-sm">Enter an email address to view security status</p>
      </div>
    )
  }

  if (loading) {
    return (
      <div className={`p-4 bg-gray-50 rounded-lg ${className}`}>
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2"></div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className={`p-4 bg-red-50 border border-red-200 rounded-lg ${className}`}>
        <div className="flex items-center space-x-2">
          <AlertTriangle className="h-5 w-5 text-red-500" />
          <p className="text-red-700 text-sm">{error}</p>
        </div>
      </div>
    )
  }

  if (!status) {
    return null
  }

  const getSecurityLevel = () => {
    if (status.security.locked) return { level: 'high', color: 'red', text: 'Account Locked' }
    if (status.security.suspiciousActivity) return { level: 'medium', color: 'yellow', text: 'Suspicious Activity' }
    if (status.security.failedAttempts > 0) return { level: 'low', color: 'orange', text: 'Failed Attempts' }
    return { level: 'normal', color: 'green', text: 'Normal' }
  }

  const securityLevel = getSecurityLevel()

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Security Status Overview */}
      <div className="bg-white border rounded-lg p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center space-x-2">
            <Shield className="h-5 w-5" />
            <span>Security Status</span>
          </h3>
          <div className={`px-3 py-1 rounded-full text-xs font-medium bg-${securityLevel.color}-100 text-${securityLevel.color}-800`}>
            {securityLevel.text}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Account Security */}
          <div className="space-y-3">
            <h4 className="font-medium text-gray-700 flex items-center space-x-2">
              <Lock className="h-4 w-4" />
              <span>Account Security</span>
            </h4>
            
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Account Status:</span>
                <span className={`font-medium ${status.security.locked ? 'text-red-600' : 'text-green-600'}`}>
                  {status.security.locked ? 'Locked' : 'Active'}
                </span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-gray-600">Failed Attempts:</span>
                <span className={`font-medium ${status.security.failedAttempts > 0 ? 'text-orange-600' : 'text-gray-900'}`}>
                  {status.security.failedAttempts}
                </span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-gray-600">Email Verified:</span>
                <span className={`font-medium ${status.recovery.emailVerified ? 'text-green-600' : 'text-orange-600'}`}>
                  {status.recovery.emailVerified ? 'Yes' : 'No'}
                </span>
              </div>
              
              {status.security.suspiciousActivity && (
                <div className="flex items-center space-x-2 text-yellow-600">
                  <AlertTriangle className="h-4 w-4" />
                  <span className="text-sm">Suspicious activity detected</span>
                </div>
              )}
            </div>
          </div>

          {/* Recovery Options */}
          <div className="space-y-3">
            <h4 className="font-medium text-gray-700 flex items-center space-x-2">
              <Eye className="h-4 w-4" />
              <span>Recovery Status</span>
            </h4>
            
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Password Reset:</span>
                <span className={`font-medium ${status.recovery.canRequestReset ? 'text-green-600' : 'text-red-600'}`}>
                  {status.recovery.canRequestReset ? 'Available' : 'Limited'}
                </span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-gray-600">Reset Attempts Left:</span>
                <span className="font-medium text-gray-900">
                  {status.recovery.resetRequestsRemaining}
                </span>
              </div>
              
              {status.recovery.nextResetAvailable && (
                <div className="flex justify-between">
                  <span className="text-gray-600">Next Reset Available:</span>
                  <span className="font-medium text-gray-900">
                    {new Date(status.recovery.nextResetAvailable).toLocaleTimeString()}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Lockout Information */}
        {status.security.locked && status.security.lockoutExpires && (
          <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Clock className="h-4 w-4 text-red-500" />
                <span className="text-red-700 text-sm">
                  Account locked until {new Date(status.security.lockoutExpires).toLocaleString()}
                </span>
              </div>
              <button
                onClick={unlockAccount}
                className="px-3 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-700"
              >
                Unlock Now
              </button>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="mt-4 flex space-x-2">
          <button
            onClick={fetchSecurityStatus}
            className="px-3 py-1 bg-gray-100 text-gray-700 text-sm rounded hover:bg-gray-200"
          >
            Refresh
          </button>
          
          {!status.recovery.emailVerified && (
            <button
              onClick={() => {
                // Trigger email verification
                fetch('/api/auth/verify-email', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ action: 'request', email })
                })
              }}
              className="px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700"
            >
              Verify Email
            </button>
          )}
        </div>
      </div>

      {/* Recent Security Events */}
      {showEvents && (
        <div className="bg-white border rounded-lg p-4">
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center space-x-2">
            <Eye className="h-5 w-5" />
            <span>Recent Security Events</span>
          </h3>
          
          {events.length === 0 ? (
            <p className="text-gray-500 text-sm">No recent security events</p>
          ) : (
            <div className="space-y-2">
              {events.map((event) => (
                <div key={event.id} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                  <div className="flex items-center space-x-3">
                    <div className="flex items-center space-x-2">
                      <User className="h-4 w-4 text-gray-400" />
                      <span className="text-sm font-medium">{event.action}</span>
                    </div>
                    {event.ipAddress && (
                      <div className="flex items-center space-x-1 text-xs text-gray-500">
                        <Globe className="h-3 w-3" />
                        <span>{event.ipAddress}</span>
                      </div>
                    )}
                  </div>
                  <span className="text-xs text-gray-500">
                    {new Date(event.timestamp).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
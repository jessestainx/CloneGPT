'use client'

import { useSession, signOut } from 'next-auth/react'
import { useState, useEffect } from 'react'
import { User, Mail, Github, Chrome, Shield, Key, Trash2, Save, ExternalLink } from 'lucide-react'
import { useRouter } from 'next/navigation'

interface UserProfile {
  id: string
  name: string | null
  email: string
  image: string | null
  role: string
  githubUsername: string | null
  createdAt: string
  accounts: Array<{
    provider: string
    providerAccountId: string
  }>
}

export default function ProfilePage() {
  const { data: session, status, update } = useSession()
  const router = useRouter()
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth/signin')
      return
    }

    if (session?.user) {
      fetchProfile()
    }
  }, [session, status])

  const fetchProfile = async () => {
    try {
      const response = await fetch('/api/user/profile')
      if (response.ok) {
        const data = await response.json()
        setProfile(data)
        setName(data.name || '')
      }
    } catch (error) {
      console.error('Failed to fetch profile:', error)
    } finally {
      setLoading(false)
    }
  }

  const updateProfile = async () => {
    setSaving(true)
    try {
      const response = await fetch('/api/user/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
      })

      if (response.ok) {
        setMessage('Profile updated successfully!')
        await update() // Refresh session
        setTimeout(() => setMessage(''), 3000)
      } else {
        setMessage('Failed to update profile')
      }
    } catch (error) {
      setMessage('Failed to update profile')
    } finally {
      setSaving(false)
    }
  }

  const unlinkAccount = async (provider: string) => {
    if (!confirm(`Are you sure you want to unlink your ${provider} account?`)) {
      return
    }

    try {
      const response = await fetch('/api/user/unlink-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider })
      })

      if (response.ok) {
        setMessage('Account unlinked successfully!')
        fetchProfile()
        setTimeout(() => setMessage(''), 3000)
      } else {
        setMessage('Failed to unlink account')
      }
    } catch (error) {
      setMessage('Failed to unlink account')
    }
  }

  const linkAccount = (provider: string) => {
    window.location.href = `/api/auth/signin/${provider}?callbackUrl=/profile`
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-indigo-600"></div>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Profile not found</h1>
          <button
            onClick={() => router.push('/dashboard')}
            className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700"
          >
            Go to Dashboard
          </button>
        </div>
      </div>
    )
  }

  const getProviderIcon = (provider: string) => {
    switch (provider) {
      case 'google':
        return <Chrome className="h-5 w-5 text-red-500" />
      case 'github':
        return <Github className="h-5 w-5 text-gray-900" />
      case 'email':
        return <Mail className="h-5 w-5 text-blue-500" />
      default:
        return <Key className="h-5 w-5 text-gray-500" />
    }
  }

  const linkedProviders = profile.accounts.map(acc => acc.provider)
  const availableProviders = ['google', 'github'].filter(p => !linkedProviders.includes(p))

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white shadow rounded-lg">
          <div className="px-6 py-4 border-b border-gray-200">
            <h1 className="text-2xl font-bold text-gray-900 flex items-center">
              <User className="h-6 w-6 mr-2" />
              Profile Settings
            </h1>
          </div>

          {message && (
            <div className="mx-6 mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-green-700">{message}</p>
            </div>
          )}

          <div className="p-6 space-y-8">
            {/* Basic Information */}
            <div>
              <h2 className="text-lg font-medium text-gray-900 mb-4">Basic Information</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    placeholder="Enter your name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email
                  </label>
                  <input
                    type="email"
                    value={profile.email}
                    disabled
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Role
                  </label>
                  <div className="flex items-center space-x-2">
                    <Shield className="h-4 w-4 text-gray-500" />
                    <span className="text-sm text-gray-900 capitalize">{profile.role}</span>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Member Since
                  </label>
                  <span className="text-sm text-gray-900">
                    {new Date(profile.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
              <div className="mt-4">
                <button
                  onClick={updateProfile}
                  disabled={saving}
                  className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 disabled:opacity-50 flex items-center space-x-2"
                >
                  <Save className="h-4 w-4" />
                  <span>{saving ? 'Saving...' : 'Save Changes'}</span>
                </button>
              </div>
            </div>

            {/* Connected Accounts */}
            <div>
              <h2 className="text-lg font-medium text-gray-900 mb-4">Connected Accounts</h2>
              <div className="space-y-3">
                {profile.accounts.map((account) => (
                  <div key={account.provider} className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                    <div className="flex items-center space-x-3">
                      {getProviderIcon(account.provider)}
                      <div>
                        <p className="font-medium text-gray-900 capitalize">{account.provider}</p>
                        <p className="text-sm text-gray-500">
                          Connected as {account.providerAccountId}
                          {account.provider === 'github' && profile.githubUsername && (
                            <span> ({profile.githubUsername})</span>
                          )}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => unlinkAccount(account.provider)}
                      className="text-red-600 hover:text-red-700 flex items-center space-x-1"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>Unlink</span>
                    </button>
                  </div>
                ))}

                {availableProviders.length > 0 && (
                  <div className="pt-4 border-t border-gray-200">
                    <h3 className="text-sm font-medium text-gray-700 mb-3">Link Additional Accounts</h3>
                    <div className="space-y-2">
                      {availableProviders.map((provider) => (
                        <button
                          key={provider}
                          onClick={() => linkAccount(provider)}
                          className="flex items-center space-x-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 w-full text-left"
                        >
                          {getProviderIcon(provider)}
                          <span className="capitalize">Connect {provider}</span>
                          <ExternalLink className="h-4 w-4 ml-auto" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Account Actions */}
            <div className="pt-6 border-t border-gray-200">
              <h2 className="text-lg font-medium text-gray-900 mb-4">Account Actions</h2>
              <div className="space-y-3">
                <button
                  onClick={() => signOut({ callbackUrl: '/' })}
                  className="bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700"
                >
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
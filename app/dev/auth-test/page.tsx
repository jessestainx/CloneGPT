'use client';

/**
 * Authentication Testing Page
 * 
 * This page provides a comprehensive testing interface for the mock authentication
 * system. Only available in development mode.
 */

import { useState, useEffect } from 'react';
import { useSession, signIn, signOut } from 'next-auth/react';
import { MockUser } from '@/lib/integrations/auth/mock';
import MockUserSwitcher from '@/components/dev/MockUserSwitcher';

export default function AuthTestPage() {
  const { data: session, status } = useSession();
  const [mockUsers, setMockUsers] = useState<MockUser[]>([]);
  const [authStatus, setAuthStatus] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [testResults, setTestResults] = useState<any[]>([]);

  useEffect(() => {
    // Only allow in development
    if (process.env.NODE_ENV !== 'development' && process.env.NEXT_PUBLIC_ENABLE_MOCKS !== 'true') {
      window.location.href = '/';
      return;
    }

    fetchMockUsers();
    fetchAuthStatus();
  }, []);

  const fetchMockUsers = async () => {
    try {
      const response = await fetch('/api/auth/mock/users');
      if (response.ok) {
        const data = await response.json();
        setMockUsers(data.users || []);
      }
    } catch (error) {
      console.error('Failed to fetch mock users:', error);
    }
  };

  const fetchAuthStatus = async () => {
    try {
      // This would call a utility function to get auth status
      const mockStatus = {
        isMockMode: true,
        providers: {
          google: { configured: false, mock: true },
          github: { configured: false, mock: true },
          email: { configured: false, mock: true },
          credentials: { configured: true, mock: true }
        },
        testUsers: mockUsers.length
      };
      setAuthStatus(mockStatus);
    } catch (error) {
      console.error('Failed to fetch auth status:', error);
    }
  };

  const testProvider = async (provider: string) => {
    setLoading(true);
    const startTime = Date.now();
    
    try {
      const result = await signIn(provider, { redirect: false });
      const endTime = Date.now();
      
      const testResult = {
        provider,
        success: result?.ok || false,
        error: result?.error || null,
        duration: endTime - startTime,
        timestamp: new Date().toISOString()
      };
      
      setTestResults(prev => [testResult, ...prev.slice(0, 9)]); // Keep last 10 results
    } catch (error) {
      const endTime = Date.now();
      const testResult = {
        provider,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: endTime - startTime,
        timestamp: new Date().toISOString()
      };
      
      setTestResults(prev => [testResult, ...prev.slice(0, 9)]);
    } finally {
      setLoading(false);
    }
  };

  const testCredentialsLogin = async (email: string, password: string) => {
    setLoading(true);
    const startTime = Date.now();
    
    try {
      const result = await signIn('credentials', {
        email,
        password,
        redirect: false
      });
      const endTime = Date.now();
      
      const testResult = {
        provider: 'credentials',
        success: result?.ok || false,
        error: result?.error || null,
        duration: endTime - startTime,
        timestamp: new Date().toISOString(),
        details: { email }
      };
      
      setTestResults(prev => [testResult, ...prev.slice(0, 9)]);
    } catch (error) {
      const endTime = Date.now();
      const testResult = {
        provider: 'credentials',
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: endTime - startTime,
        timestamp: new Date().toISOString(),
        details: { email }
      };
      
      setTestResults(prev => [testResult, ...prev.slice(0, 9)]);
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    try {
      await signOut({ redirect: false });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-6xl mx-auto px-4">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                🧪 Authentication Testing Dashboard
              </h1>
              <p className="text-gray-600 mt-1">
                Development mode - Test mock authentication providers and flows
              </p>
            </div>
            <MockUserSwitcher />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Current Session */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              Current Session
            </h2>
            
            {status === 'loading' ? (
              <div className="flex items-center gap-2 text-gray-500">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-400"></div>
                Loading session...
              </div>
            ) : session ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  {session.user?.image && (
                    <img
                      src={session.user.image}
                      alt={session.user.name || 'User'}
                      className="w-12 h-12 rounded-full"
                    />
                  )}
                  <div>
                    <p className="font-medium text-gray-900">
                      {session.user?.name || 'Unknown User'}
                    </p>
                    <p className="text-sm text-gray-500">
                      {session.user?.email}
                    </p>
                  </div>
                </div>
                
                <div className="bg-gray-50 rounded-md p-3">
                  <pre className="text-xs text-gray-700 overflow-x-auto">
                    {JSON.stringify(session, null, 2)}
                  </pre>
                </div>
                
                <button
                  onClick={handleSignOut}
                  disabled={loading}
                  className="w-full px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50"
                >
                  {loading ? 'Signing out...' : 'Sign Out'}
                </button>
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-gray-500 mb-4">No active session</p>
                <p className="text-sm text-gray-400">
                  Use the provider tests below to sign in
                </p>
              </div>
            )}
          </div>

          {/* Provider Tests */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              Provider Tests
            </h2>
            
            <div className="space-y-3">
              {/* Google Provider */}
              <div className="flex items-center justify-between p-3 border border-gray-200 rounded-md">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white font-bold">
                    G
                  </div>
                  <div>
                    <p className="font-medium">Google (Mock)</p>
                    <p className="text-xs text-gray-500">OAuth 2.0 flow</p>
                  </div>
                </div>
                <button
                  onClick={() => testProvider('google')}
                  disabled={loading}
                  className="px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 disabled:opacity-50"
                >
                  Test
                </button>
              </div>

              {/* GitHub Provider */}
              <div className="flex items-center justify-between p-3 border border-gray-200 rounded-md">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-gray-800 rounded-md flex items-center justify-center text-white font-bold">
                    GH
                  </div>
                  <div>
                    <p className="font-medium">GitHub (Mock)</p>
                    <p className="text-xs text-gray-500">OAuth 2.0 flow</p>
                  </div>
                </div>
                <button
                  onClick={() => testProvider('github')}
                  disabled={loading}
                  className="px-3 py-1 bg-gray-800 text-white text-sm rounded hover:bg-gray-900 disabled:opacity-50"
                >
                  Test
                </button>
              </div>

              {/* Email Provider */}
              <div className="flex items-center justify-between p-3 border border-gray-200 rounded-md">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-green-500 rounded-md flex items-center justify-center text-white font-bold">
                    @
                  </div>
                  <div>
                    <p className="font-medium">Email (Mock)</p>
                    <p className="text-xs text-gray-500">Magic link flow</p>
                  </div>
                </div>
                <button
                  onClick={() => testProvider('email')}
                  disabled={loading}
                  className="px-3 py-1 bg-green-600 text-white text-sm rounded hover:bg-green-700 disabled:opacity-50"
                >
                  Test
                </button>
              </div>
            </div>

            {/* Credentials Test */}
            <div className="mt-6 pt-6 border-t border-gray-200">
              <h3 className="font-medium text-gray-900 mb-3">Credentials Test</h3>
              <div className="space-y-3">
                {mockUsers.slice(0, 3).map((user) => (
                  <div key={user.id} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                    <div>
                      <p className="text-sm font-medium">{user.name}</p>
                      <p className="text-xs text-gray-500">{user.email}</p>
                    </div>
                    <button
                      onClick={() => testCredentialsLogin(user.email, 'test123')}
                      disabled={loading}
                      className="px-2 py-1 bg-gray-600 text-white text-xs rounded hover:bg-gray-700 disabled:opacity-50"
                    >
                      Login
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Mock Users */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              Mock Users ({mockUsers.length})
            </h2>
            
            <div className="space-y-3 max-h-64 overflow-y-auto">
              {mockUsers.map((user) => (
                <div key={user.id} className="p-3 border border-gray-200 rounded-md">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center overflow-hidden">
                      {user.image ? (
                        <img src={user.image} alt={user.name} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-sm font-medium">{user.name.charAt(0)}</span>
                      )}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-sm">{user.name}</p>
                      <p className="text-xs text-gray-500">{user.email}</p>
                      <div className="flex gap-1 mt-1">
                        <span className="text-xs bg-gray-100 text-gray-800 px-2 py-0.5 rounded">
                          {user.role}
                        </span>
                        <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded">
                          {user.provider}
                        </span>
                        {user.subscription && (
                          <span className="text-xs bg-green-100 text-green-800 px-2 py-0.5 rounded">
                            {user.subscription.plan}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Test Results */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              Test Results
            </h2>
            
            {testResults.length === 0 ? (
              <p className="text-gray-500 text-center py-8">
                No test results yet. Run some provider tests to see results here.
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {testResults.map((result, index) => (
                  <div
                    key={index}
                    className={`p-3 rounded-md border ${
                      result.success 
                        ? 'bg-green-50 border-green-200' 
                        : 'bg-red-50 border-red-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${
                          result.success ? 'bg-green-500' : 'bg-red-500'
                        }`}></span>
                        <span className="font-medium text-sm">
                          {result.provider}
                        </span>
                        <span className="text-xs text-gray-500">
                          {result.duration}ms
                        </span>
                      </div>
                      <span className="text-xs text-gray-400">
                        {new Date(result.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    {result.error && (
                      <p className="text-xs text-red-600 mt-1">
                        {result.error}
                      </p>
                    )}
                    {result.details && (
                      <p className="text-xs text-gray-500 mt-1">
                        {JSON.stringify(result.details)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Auth Status */}
        {authStatus && (
          <div className="mt-6 bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              Authentication Status
            </h2>
            <div className="bg-gray-50 rounded-md p-4">
              <pre className="text-sm text-gray-700 overflow-x-auto">
                {JSON.stringify(authStatus, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
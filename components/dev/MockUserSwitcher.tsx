'use client';

/**
 * Mock User Switcher Component
 * 
 * This component provides a development utility for switching between different
 * mock users during testing. Only visible in development mode.
 */

import { useState, useEffect } from 'react';
import { useSession, signIn, signOut } from 'next-auth/react';
import { MockUser } from '@/lib/integrations/auth/mock';

interface MockUserSwitcherProps {
  className?: string;
}

export default function MockUserSwitcher({ className = '' }: MockUserSwitcherProps) {
  const { data: session, status } = useSession();
  const [mockUsers, setMockUsers] = useState<MockUser[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isMockMode, setIsMockMode] = useState(false);

  // Only show in development
  useEffect(() => {
    const isDev = process.env.NODE_ENV === 'development';
    const enableMocks = process.env.NEXT_PUBLIC_ENABLE_MOCKS === 'true';
    setIsMockMode(isDev || enableMocks);

    if (isDev || enableMocks) {
      fetchMockUsers();
    }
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

  const switchToUser = async (user: MockUser) => {
    setLoading(true);
    try {
      // Sign out current user first
      if (session) {
        await signOut({ redirect: false });
      }

      // Small delay to ensure signout completes
      await new Promise(resolve => setTimeout(resolve, 500));

      // Sign in with the selected mock user
      const result = await signIn('credentials', {
        email: user.email,
        password: 'test123', // Mock password
        redirect: false
      });

      if (result?.ok) {
        // Refresh the page to update session
        window.location.reload();
      } else {
        console.error('Failed to switch user:', result?.error);
      }
    } catch (error) {
      console.error('Error switching user:', error);
    } finally {
      setLoading(false);
      setIsOpen(false);
    }
  };

  // Don't render in production or if not in mock mode
  if (!isMockMode) {
    return null;
  }

  return (
    <div className={`relative ${className}`}>
      {/* Toggle Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 text-sm bg-yellow-100 text-yellow-800 border border-yellow-300 rounded-md hover:bg-yellow-200 transition-colors"
        title="Switch Mock User (Development Only)"
      >
        <span>🧪</span>
        <span className="hidden sm:inline">
          {session?.user?.name || 'No User'}
        </span>
        <svg
          className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute top-full left-0 mt-1 w-80 bg-white border border-gray-200 rounded-lg shadow-lg z-50">
          <div className="p-3 border-b border-gray-200">
            <h3 className="font-semibold text-gray-900">Mock User Switcher</h3>
            <p className="text-xs text-gray-500 mt-1">
              Development mode - Switch between test users
            </p>
          </div>

          <div className="max-h-64 overflow-y-auto">
            {mockUsers.map((user) => (
              <button
                key={user.id}
                onClick={() => switchToUser(user)}
                disabled={loading}
                className={`w-full p-3 text-left hover:bg-gray-50 border-b border-gray-100 last:border-b-0 transition-colors ${
                  session?.user?.email === user.email ? 'bg-blue-50 border-blue-200' : ''
                } ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <div className="flex items-center gap-3">
                  {/* Avatar */}
                  <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center overflow-hidden">
                    {user.image ? (
                      <img
                        src={user.image}
                        alt={user.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-sm font-medium text-gray-600">
                        {user.name.charAt(0)}
                      </span>
                    )}
                  </div>

                  {/* User Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-gray-900 truncate">
                        {user.name}
                      </p>
                      {session?.user?.email === user.email && (
                        <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded">
                          Current
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-500 truncate">
                      {user.email}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`text-xs px-2 py-0.5 rounded ${
                        user.role === 'admin' ? 'bg-red-100 text-red-800' :
                        user.role === 'enterprise' ? 'bg-purple-100 text-purple-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {user.role}
                      </span>
                      <span className="text-xs text-gray-400">
                        {user.provider}
                      </span>
                      {user.subscription && (
                        <span className={`text-xs px-2 py-0.5 rounded ${
                          user.subscription.plan === 'enterprise' ? 'bg-purple-100 text-purple-800' :
                          user.subscription.plan === 'business' ? 'bg-blue-100 text-blue-800' :
                          user.subscription.plan === 'creator' ? 'bg-green-100 text-green-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {user.subscription.plan}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Footer */}
          <div className="p-3 border-t border-gray-200 bg-gray-50">
            <div className="flex items-center justify-between">
              <span className="text-xs text-gray-500">
                {mockUsers.length} test users available
              </span>
              <button
                onClick={() => setIsOpen(false)}
                className="text-xs text-gray-500 hover:text-gray-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Loading Overlay */}
      {loading && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg">
            <div className="flex items-center gap-3">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
              <span>Switching user...</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
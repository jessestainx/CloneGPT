'use client'

import { useSearchParams } from 'next/navigation'
import { AlertCircle, ArrowLeft, Zap } from 'lucide-react'
import Link from 'next/link'

const errorMessages = {
  Configuration: 'There is a problem with the server configuration. Please contact support.',
  AccessDenied: 'You do not have permission to sign in. Your account may be suspended.',
  Verification: 'The verification token has expired or has already been used. Please request a new one.',
  Default: 'An error occurred during authentication. Please try again.',
  Signin: 'Sign in failed. Please try signing in with a different account.',
  OAuthSignin: 'OAuth sign in failed. Please try signing in with a different account.',
  OAuthCallback: 'OAuth callback failed. Please try signing in with a different account.',
  OAuthCreateAccount: 'Failed to create account with OAuth provider. Please try a different method.',
  EmailCreateAccount: 'Failed to create account with email. Please try a different method.',
  Callback: 'Authentication callback failed. Please try signing in again.',
  OAuthAccountNotLinked: 'To confirm your identity, sign in with the same account you used originally.',
  EmailSignin: 'Email sign in failed. Please check your email address and try again.',
  CredentialsSignin: 'Invalid email or password. Please check your credentials and try again.',
  SessionRequired: 'Please sign in to access this page.',
  AccountLocked: 'Your account has been temporarily locked due to multiple failed login attempts.',
  TooManyAttempts: 'Too many login attempts. Please wait before trying again.',
  SuspiciousActivity: 'Unusual activity detected. Please verify your identity or contact support.',
  WeakPassword: 'Password does not meet security requirements.',
  PasswordExpired: 'Your password has expired. Please reset your password.',
}

export default function AuthError() {
  const searchParams = useSearchParams()
  const error = searchParams.get('error') as keyof typeof errorMessages

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 to-orange-50 flex items-center justify-center">
      <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center space-x-2 mb-4">
            <Zap className="h-8 w-8 text-indigo-600" />
            <h1 className="text-2xl font-bold text-gray-900">CloneGPT</h1>
          </div>
          <div className="flex items-center justify-center mb-4">
            <AlertCircle className="h-12 w-12 text-red-500" />
          </div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Authentication Error</h2>
          <p className="text-gray-600">
            {errorMessages[error] || errorMessages.Default}
          </p>
        </div>

        <div className="space-y-4">
          <Link
            href="/auth/signin"
            className="w-full bg-indigo-600 text-white py-2 px-4 rounded-lg hover:bg-indigo-700 flex items-center justify-center space-x-2"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Try Again</span>
          </Link>

          {(error === 'CredentialsSignin' || error === 'AccountLocked') && (
            <Link
              href="/auth/reset-password"
              className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 flex items-center justify-center"
            >
              Reset Password
            </Link>
          )}

          {error === 'SuspiciousActivity' && (
            <Link
              href="/auth/verify-identity?reason=suspicious_activity"
              className="w-full bg-orange-600 text-white py-2 px-4 rounded-lg hover:bg-orange-700 flex items-center justify-center space-x-2"
            >
              <span>Verify Identity</span>
            </Link>
          )}

          <Link
            href="/"
            className="w-full bg-gray-100 text-gray-700 py-2 px-4 rounded-lg hover:bg-gray-200 flex items-center justify-center"
          >
            Go Home
          </Link>
        </div>

        {error && (
          <div className="mt-6 p-3 bg-red-50 rounded-lg">
            <p className="text-xs text-red-700">
              <strong>Error Code:</strong> {error}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
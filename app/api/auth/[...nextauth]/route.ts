import NextAuth, { NextAuthOptions } from 'next-auth'
import { PrismaAdapter } from '@next-auth/prisma-adapter'
import { prisma } from '@/lib/database'
import { getAuthProviders, isMockAuthMode } from '@/lib/integrations/auth/providers'
import { mockAuthService } from '@/lib/integrations/auth/mock'
import bcrypt from 'bcryptjs'

const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  
  providers: getAuthProviders(),

  pages: {
    signIn: '/auth/signin',
    error: '/auth/error',
    verifyRequest: '/auth/verify-request',
  },

  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
    updateAge: 24 * 60 * 60, // 24 hours
  },

  jwt: {
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },

  callbacks: {
    async jwt({ token, user, account, profile }) {
      // Initial sign in
      if (user) {
        token.id = user.id
        token.role = user.role || 'user'
        
        // In mock mode, get additional user data
        if (isMockAuthMode() && user.email) {
          const mockUser = mockAuthService.getUserByEmail(user.email);
          if (mockUser) {
            token.role = mockUser.role;
            token.githubToken = mockUser.githubToken;
            token.githubUsername = mockUser.githubUsername;
            token.stripeCustomerId = mockUser.stripeCustomerId;
            token.subscription = mockUser.subscription;
          }
        }
      }

      // Store GitHub token for repository operations
      if (account?.provider === 'github' && account.access_token) {
        token.githubToken = account.access_token
        
        // Update user with GitHub token (skip in mock mode)
        if (!isMockAuthMode()) {
          try {
            await prisma.user.update({
              where: { id: token.id as string },
              data: { 
                githubToken: account.access_token,
                githubUsername: (profile as any)?.login || (profile as any)?.username
              }
            })
          } catch (error) {
            console.error('Failed to update GitHub token:', error)
          }
        }
      }

      return token
    },
    
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id as string
        session.user.role = token.role as string
        session.user.githubToken = token.githubToken as string
        session.user.githubUsername = token.githubUsername as string
        session.user.stripeCustomerId = token.stripeCustomerId as string
        session.user.subscription = token.subscription as any
      }
      return session
    },

    async signIn({ user, account, profile, email, credentials }) {
      try {
        // In mock mode, handle mock user selection
        if (isMockAuthMode() && account?.provider && typeof window !== 'undefined') {
          const urlParams = new URLSearchParams(window.location.search);
          const mockUserEmail = urlParams.get('mock_user');
          
          if (mockUserEmail) {
            const mockUser = mockAuthService.getUserByEmail(mockUserEmail);
            if (mockUser) {
              // Update user object with mock user data
              user.id = mockUser.id;
              user.email = mockUser.email;
              user.name = mockUser.name;
              user.image = mockUser.image;
              user.role = mockUser.role;
            }
          }
        }

        // Check if user account is banned or suspended
        if (user.email && !isMockAuthMode()) {
          const dbUser = await prisma.user.findUnique({
            where: { email: user.email }
          });

          if (dbUser?.banned) {
            throw new Error('AccountSuspended');
          }

          // Check account security status
          const { AuthSecurityService } = await import('@/lib/auth/security');
          const securityStatus = await AuthSecurityService.getAccountSecurityStatus(user.email);
          
          if (securityStatus.locked) {
            throw new Error('AccountLocked');
          }

          if (securityStatus.suspiciousActivity && dbUser) {
            // Log suspicious activity but allow sign-in with additional monitoring
            await prisma.auditLog.create({
              data: {
                userId: dbUser.id,
                action: 'SUSPICIOUS_SIGNIN_ATTEMPT',
                metadata: {
                  provider: account?.provider,
                  email: user.email
                }
              }
            });
          }
        }

        // Allow all sign-ins for configured providers
        if (account?.provider === 'google' || account?.provider === 'github' || account?.provider === 'email') {
          return true
        }

        // Handle credentials provider
        if (account?.provider === 'credentials') {
          return true
        }

        return false
      } catch (error) {
        console.error('SignIn callback error:', error);
        
        // Return specific error messages for different scenarios
        if (error instanceof Error) {
          if (error.message === 'AccountSuspended') {
            throw new Error('AccessDenied');
          }
          if (error.message === 'AccountLocked') {
            throw new Error('AccountLocked');
          }
        }
        
        return false;
      }
    },

    async redirect({ url, baseUrl }) {
      // Allows relative callback URLs
      if (url.startsWith("/")) return `${baseUrl}${url}`
      // Allows callback URLs on the same origin
      else if (new URL(url).origin === baseUrl) return url
      return baseUrl
    }
  },

  events: {
    async signIn({ user, account, profile, isNewUser }) {
      // Log sign-in events
      try {
        await prisma.auditLog.create({
          data: {
            userId: user.id,
            action: 'SIGN_IN',
            metadata: {
              provider: account?.provider,
              isNewUser,
              userAgent: 'unknown' // Would need to pass from request
            }
          }
        })
      } catch (error) {
        console.error('Failed to log sign-in event:', error)
      }
    },

    async signOut({ session, token }) {
      // Log sign-out events
      try {
        if (token?.id) {
          await prisma.auditLog.create({
            data: {
              userId: token.id as string,
              action: 'SIGN_OUT',
              metadata: {}
            }
          })
        }
      } catch (error) {
        console.error('Failed to log sign-out event:', error)
      }
    },

    async createUser({ user }) {
      // Log user creation
      try {
        await prisma.auditLog.create({
          data: {
            userId: user.id,
            action: 'USER_CREATED',
            metadata: {
              email: user.email,
              name: user.name
            }
          }
        })
      } catch (error) {
        console.error('Failed to log user creation:', error)
      }
    },

    async linkAccount({ user, account, profile }) {
      // Log account linking
      try {
        await prisma.auditLog.create({
          data: {
            userId: user.id,
            action: 'ACCOUNT_LINKED',
            metadata: {
              provider: account.provider,
              providerAccountId: account.providerAccountId
            }
          }
        })
      } catch (error) {
        console.error('Failed to log account linking:', error)
      }
    }
  },

  secret: process.env.NEXTAUTH_SECRET,
  debug: process.env.NODE_ENV === 'development',
}

const handler = NextAuth(authOptions)

export { handler as GET, handler as POST }
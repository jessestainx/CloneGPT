import { getServerSession } from 'next-auth/next'
import { NextAuthOptions } from 'next-auth'
import { prisma } from './database'
import bcrypt from 'bcryptjs'

export async function getCurrentUser() {
  try {
    const session = await getServerSession()
    if (!session?.user?.email) return null
    
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: {
        subscriptions: {
          where: { status: 'ACTIVE' },
          orderBy: { createdAt: 'desc' },
          take: 1
        },
        accounts: {
          select: {
            provider: true,
            providerAccountId: true
          }
        }
      }
    })
    
    return user
  } catch (error) {
    console.error('Get current user error:', error)
    return null
  }
}

export async function requireAuth() {
  const user = await getCurrentUser()
  if (!user) {
    throw new Error('Authentication required')
  }
  return user
}

export async function checkUserPlan(userId: string) {
  try {
    const subscription = await prisma.subscription.findFirst({
      where: { 
        userId,
        status: 'ACTIVE'
      },
      orderBy: { createdAt: 'desc' }
    })
    
    return subscription?.plan || 'explorer'
  } catch (error) {
    console.error('Check user plan error:', error)
    return 'explorer'
  }
}

export async function getUserAnalysisCount(userId: string) {
  try {
    const count = await prisma.analysis.count({
      where: { userId }
    })
    return count
  } catch (error) {
    console.error('Get analysis count error:', error)
    return 0
  }
}

export async function createUserWithPassword(email: string, password: string, name?: string) {
  try {
    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email }
    })

    if (existingUser) {
      throw new Error('User already exists')
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12)

    // Create user
    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name: name || null,
        role: 'user'
      }
    })

    return user
  } catch (error) {
    console.error('Create user error:', error)
    throw error
  }
}

export async function updateUserPassword(userId: string, currentPassword: string, newPassword: string) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId }
    })

    if (!user || !user.password) {
      throw new Error('User not found or no password set')
    }

    // Verify current password
    const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password)
    if (!isCurrentPasswordValid) {
      throw new Error('Current password is incorrect')
    }

    // Hash new password
    const hashedNewPassword = await bcrypt.hash(newPassword, 12)

    // Update password
    await prisma.user.update({
      where: { id: userId },
      data: { password: hashedNewPassword }
    })

    return true
  } catch (error) {
    console.error('Update password error:', error)
    throw error
  }
}

export async function linkGitHubAccount(userId: string, githubToken: string, githubUsername: string) {
  try {
    await prisma.user.update({
      where: { id: userId },
      data: {
        githubToken,
        githubUsername
      }
    })

    // Log the action
    await prisma.auditLog.create({
      data: {
        userId,
        action: 'GITHUB_LINKED',
        metadata: {
          githubUsername
        }
      }
    })

    return true
  } catch (error) {
    console.error('Link GitHub account error:', error)
    throw error
  }
}

export async function getUserConnectedAccounts(userId: string) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        accounts: {
          select: {
            provider: true,
            providerAccountId: true,
            type: true
          }
        }
      }
    })

    return user?.accounts || []
  } catch (error) {
    console.error('Get connected accounts error:', error)
    return []
  }
}
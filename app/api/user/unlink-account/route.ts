import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { prisma } from '@/lib/database'

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession()
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { provider } = await request.json()

    if (!provider || typeof provider !== 'string') {
      return NextResponse.json({ error: 'Invalid provider' }, { status: 400 })
    }

    // Get user
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: {
        accounts: true
      }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Check if user has multiple accounts or a password
    const hasMultipleAccounts = user.accounts.length > 1
    const hasPassword = !!user.password

    if (!hasMultipleAccounts && !hasPassword) {
      return NextResponse.json({ 
        error: 'Cannot unlink the only authentication method. Please set a password or link another account first.' 
      }, { status: 400 })
    }

    // Find and delete the account
    const account = await prisma.account.findFirst({
      where: {
        userId: user.id,
        provider: provider
      }
    })

    if (!account) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 })
    }

    await prisma.account.delete({
      where: { id: account.id }
    })

    // Clear GitHub-specific data if unlinking GitHub
    if (provider === 'github') {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          githubToken: null,
          githubUsername: null
        }
      })
    }

    // Log the action
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'ACCOUNT_UNLINKED',
        metadata: {
          provider: provider
        }
      }
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Account unlink error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
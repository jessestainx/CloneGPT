import { NextRequest, NextResponse } from 'next/server'
import { getDeploymentService } from '@/lib/integrations/deployment'
import { getCurrentUser } from '@/lib/auth'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const deploymentId = params.id
    const { searchParams } = new URL(request.url)
    const follow = searchParams.get('follow') === 'true'
    const since = searchParams.get('since')

    // Get deployment service
    const deploymentService = await getDeploymentService()
    
    // Get deployment logs
    const logsResult = await deploymentService.getDeploymentLogs(deploymentId)

    if (!logsResult.success || !logsResult.data) {
      return NextResponse.json({ 
        error: 'Failed to get deployment logs',
        deploymentId 
      }, { status: 404 })
    }

    let logs = logsResult.data

    // Filter logs by timestamp if 'since' parameter is provided
    if (since) {
      const sinceTime = new Date(since).getTime()
      logs = logs.filter(log => {
        const logTime = extractTimestamp(log)
        return logTime && logTime >= sinceTime
      })
    }

    // Format logs for better readability
    const formattedLogs = logs.map(log => ({
      timestamp: extractTimestamp(log) || Date.now(),
      message: log,
      level: extractLogLevel(log),
      source: extractLogSource(log)
    }))

    const response = {
      deploymentId,
      logs: formattedLogs,
      totalLines: logs.length,
      hasMore: false, // In a real implementation, this would indicate if there are more logs
      lastUpdate: new Date().toISOString(),
      follow: follow
    }

    // If following logs, set appropriate headers for streaming
    if (follow) {
      return new NextResponse(JSON.stringify(response), {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive'
        }
      })
    }

    return NextResponse.json(response)

  } catch (error) {
    console.error('Error getting deployment logs:', error)
    return NextResponse.json({ 
      error: 'Failed to get deployment logs',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}

function extractTimestamp(log: string): number | null {
  // Extract timestamp from log format: [2024-01-01T12:00:00.000Z] message
  const timestampMatch = log.match(/^\[([^\]]+)\]/)
  if (timestampMatch) {
    const timestamp = new Date(timestampMatch[1]).getTime()
    return isNaN(timestamp) ? null : timestamp
  }
  return null
}

function extractLogLevel(log: string): 'info' | 'warn' | 'error' | 'debug' {
  const lowerLog = log.toLowerCase()
  
  if (lowerLog.includes('error') || lowerLog.includes('failed') || lowerLog.includes('❌')) {
    return 'error'
  } else if (lowerLog.includes('warn') || lowerLog.includes('warning') || lowerLog.includes('⚠️')) {
    return 'warn'
  } else if (lowerLog.includes('debug') || lowerLog.includes('verbose')) {
    return 'debug'
  } else {
    return 'info'
  }
}

function extractLogSource(log: string): 'build' | 'deploy' | 'system' | 'external' {
  const lowerLog = log.toLowerCase()
  
  if (lowerLog.includes('build') || lowerLog.includes('compile') || lowerLog.includes('webpack')) {
    return 'build'
  } else if (lowerLog.includes('deploy') || lowerLog.includes('upload') || lowerLog.includes('publish')) {
    return 'deploy'
  } else if (lowerLog.includes('vercel') || lowerLog.includes('system')) {
    return 'system'
  } else {
    return 'external'
  }
}
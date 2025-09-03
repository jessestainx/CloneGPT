import { NextRequest, NextResponse } from 'next/server'
import { createRepository } from '@/lib/github'
import { codeGenerator } from '@/lib/code-generator'
import { prisma } from '@/lib/prisma'

export async function POST(request: NextRequest) {
  try {
    const { analysisId, repoName, description } = await request.json()
    
    if (!analysisId || !repoName) {
      return NextResponse.json({ error: 'Analysis ID and repo name required' }, { status: 400 })
    }

    const analysis = await prisma.analysis.findUnique({
      where: { id: analysisId }
    })
    
    if (!analysis) {
      return NextResponse.json({ error: 'Analysis not found' }, { status: 404 })
    }

    const generatedCode = await codeGenerator.generateMVP({
      cloneStrategy: analysis.cloneStrategy,
      opportunities: analysis.opportunities,
      painPoints: analysis.painPoints,
      techStack: analysis.techStack
    })
    
    const repo = await createRepository(
      repoName,
      generatedCode.files,
      analysis.userId || 'demo-user'
    )

    return NextResponse.json({
      success: true,
      repository: repo,
      filesUploaded: Object.keys(generatedCode.files).length,
      projectName: generatedCode.techStack.frontend
    })
  } catch (error) {
    console.error('GitHub integration error:', error)
    return NextResponse.json({ error: 'GitHub integration failed' }, { status: 500 })
  }
}
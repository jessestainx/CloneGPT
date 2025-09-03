import { NextRequest, NextResponse } from 'next/server';
import { createGitHubRepo, deployToVercel } from '@/lib/auto-deployment';

export async function POST(request: NextRequest) {
  try {
    const { analysisId, platform, domain } = await request.json();
    
    const repoUrl = await createGitHubRepo(`clone-${analysisId}`);
    const deployUrl = await deployToVercel(repoUrl);
    
    return NextResponse.json({
      success: true,
      repoUrl,
      deployUrl
    });
    
  } catch (error) {
    return NextResponse.json({ error: 'Deployment failed' }, { status: 500 });
  }
}
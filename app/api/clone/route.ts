import { NextRequest, NextResponse } from 'next/server';
import { CloneService, CloneConfig } from '@/lib/clone-service';
import { createMonitoringService } from '@/lib/monitoring-service';

const monitoringService = createMonitoringService();
const cloneService = new CloneService(monitoringService);

export async function POST(req: NextRequest) {
  try {
    const config: CloneConfig = await req.json();

    if (!config.targetUrl) {
      return NextResponse.json(
        { error: 'Target URL is required' },
        { status: 400 }
      );
    }

    const result = await cloneService.cloneApp(config);

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Error in clone API:', error);
    
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

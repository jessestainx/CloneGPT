import { NextRequest, NextResponse } from 'next/server';
import { demoMetrics } from '@/lib/demo-data';

export async function GET(request: NextRequest) {
  return NextResponse.json(demoMetrics);
}
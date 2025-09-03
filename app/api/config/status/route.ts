import { NextRequest } from 'next/server';
import { handleConfigStatus } from '@/lib/config/middleware';

export async function GET(request: NextRequest) {
  return handleConfigStatus(request);
}
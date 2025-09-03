import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  // Demo WebSocket endpoint
  return NextResponse.json({ 
    message: 'WebSocket endpoint (demo mode)',
    status: 'available'
  })
}
import { NextRequest, NextResponse } from 'next/server'

const queue = new Map()

export async function POST(request: NextRequest) {
  const { type, payload } = await request.json()
  
  const jobId = `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  
  queue.set(jobId, {
    id: jobId,
    type,
    payload,
    status: 'queued',
    createdAt: new Date(),
    progress: 0
  })

  // Simulate processing
  setTimeout(() => {
    const job = queue.get(jobId)
    if (job) {
      job.status = 'processing'
      job.progress = 50
    }
  }, 1000)

  setTimeout(() => {
    const job = queue.get(jobId)
    if (job) {
      job.status = 'completed'
      job.progress = 100
    }
  }, 5000)

  return NextResponse.json({ jobId, status: 'queued' })
}

export async function GET(request: NextRequest) {
  const jobId = request.nextUrl.searchParams.get('jobId')
  
  if (jobId) {
    const job = queue.get(jobId)
    return NextResponse.json(job || { error: 'Job not found' })
  }

  return NextResponse.json(Array.from(queue.values()))
}
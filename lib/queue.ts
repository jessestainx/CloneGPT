interface QueueJob {
  id: string
  type: 'analysis' | 'codeGeneration' | 'deployment'
  data: any
  status: 'pending' | 'processing' | 'completed' | 'failed'
  createdAt: Date
  completedAt?: Date
  error?: string
}

class SimpleQueue {
  private jobs: Map<string, QueueJob> = new Map()
  private processing = false

  async addJob(type: QueueJob['type'], data: any): Promise<string> {
    const id = `${type}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    
    const job: QueueJob = {
      id,
      type,
      data,
      status: 'pending',
      createdAt: new Date()
    }
    
    this.jobs.set(id, job)
    this.processQueue()
    
    return id
  }

  async getJob(id: string): Promise<QueueJob | undefined> {
    return this.jobs.get(id)
  }

  private async processQueue() {
    if (this.processing) return
    
    this.processing = true
    
    const pendingJobs = Array.from(this.jobs.values())
      .filter(job => job.status === 'pending')
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    
    for (const job of pendingJobs) {
      await this.processJob(job)
    }
    
    this.processing = false
  }

  private async processJob(job: QueueJob) {
    try {
      job.status = 'processing'
      this.jobs.set(job.id, job)
      
      // Simulate processing time
      await new Promise(resolve => setTimeout(resolve, 2000))
      
      switch (job.type) {
        case 'analysis':
          await this.processAnalysis(job)
          break
        case 'codeGeneration':
          await this.processCodeGeneration(job)
          break
        case 'deployment':
          await this.processDeployment(job)
          break
      }
      
      job.status = 'completed'
      job.completedAt = new Date()
    } catch (error) {
      job.status = 'failed'
      job.error = error instanceof Error ? error.message : 'Unknown error'
    } finally {
      this.jobs.set(job.id, job)
    }
  }

  private async processAnalysis(job: QueueJob) {
    // Analysis processing logic would go here
    console.log('Processing analysis:', job.data.url)
  }

  private async processCodeGeneration(job: QueueJob) {
    // Code generation logic would go here
    console.log('Generating code for:', job.data.analysisId)
  }

  private async processDeployment(job: QueueJob) {
    // Deployment logic would go here
    console.log('Deploying:', job.data.projectName)
  }

  getQueueStats() {
    const jobs = Array.from(this.jobs.values())
    return {
      total: jobs.length,
      pending: jobs.filter(j => j.status === 'pending').length,
      processing: jobs.filter(j => j.status === 'processing').length,
      completed: jobs.filter(j => j.status === 'completed').length,
      failed: jobs.filter(j => j.status === 'failed').length
    }
  }
}

export const queue = new SimpleQueue()
interface SystemMetrics {
  cpu: number;
  memory: number;
  requests: number;
  errors: number;
  responseTime: number;
}

export class RealTimeMonitoring {
  private metrics: SystemMetrics = {
    cpu: 0,
    memory: 0,
    requests: 0,
    errors: 0,
    responseTime: 0
  };

  startMonitoring() {
    setInterval(() => {
      this.collectMetrics();
      this.checkAlerts();
    }, 5000);
  }

  private collectMetrics() {
    this.metrics = {
      cpu: Math.random() * 100,
      memory: Math.random() * 100,
      requests: Math.floor(Math.random() * 1000),
      errors: Math.floor(Math.random() * 10),
      responseTime: Math.random() * 500
    };
  }

  private checkAlerts() {
    if (this.metrics.cpu > 80) {
      this.sendAlert('High CPU usage detected');
    }
    if (this.metrics.responseTime > 300) {
      this.sendAlert('High response time detected');
    }
  }

  private sendAlert(message: string) {
    console.log(`ALERT: ${message}`);
    // Send to monitoring service
  }

  getMetrics(): SystemMetrics {
    return this.metrics;
  }
}

export const monitoring = new RealTimeMonitoring();
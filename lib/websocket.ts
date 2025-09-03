class WebSocketManager {
  private ws: WebSocket | null = null
  private reconnectAttempts = 0
  private maxReconnectAttempts = 0
  private isConnecting = false

  connect() {
    // Disabled in demo mode
    return
  }

  private reconnect() {
    // Disabled in demo mode
    return
  }

  private handleMessage(message: any) {
    // Demo mode - no real messages
  }

  private notifyProgress(data: any) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('analysis_progress', { detail: data }))
    }
  }

  private notifyComplete(data: any) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('analysis_complete', { detail: data }))
    }
  }

  send(message: any) {
    // Demo mode - no real sending
  }

  disconnect() {
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
  }

  subscribe(userId: string) {
    // Demo mode - no real subscription
  }
}

export const wsManager = new WebSocketManager()
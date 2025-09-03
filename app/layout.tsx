import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import AuthProvider from '@/components/SessionProvider'
import { IntegrationProvider } from '@/contexts/IntegrationContext'
import MainLayout from '@/components/MainLayout'
import { initializeAppMonitoring } from '@/lib/monitoring/startup'

// Initialize monitoring system
if (typeof window === 'undefined') {
  initializeAppMonitoring().catch(error => {
    console.error('Failed to initialize monitoring:', error);
  });
}

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'CloneGPT - AI Clone Factory',
  description: 'Turn any app into a $35k/month opportunity in 72 hours',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <AuthProvider>
          <IntegrationProvider>
            <MainLayout>
              {children}
            </MainLayout>
          </IntegrationProvider>
        </AuthProvider>
      </body>
    </html>
  )
}
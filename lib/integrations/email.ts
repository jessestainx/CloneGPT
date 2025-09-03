export async function sendWelcomeEmail(email: string, name: string) {
  console.log('Demo email sent to:', email, 'Welcome', name)
  return { success: true }
}

export async function sendAnalysisComplete(email: string, analysisUrl: string, appName: string, score: number) {
  console.log('Demo analysis email:', email, appName, score)
  return { success: true }
}

export async function sendCodeGenerated(email: string, cloneName: string, downloadUrl: string) {
  console.log('Demo code email:', email, cloneName)
  return { success: true }
}
export const plans = {
  explorer: { price: 0, analyses: 3, features: ['Basic analysis', 'Community support'] },
  founder: { price: 97, analyses: 20, features: ['Complete analysis', 'Code generation', 'Priority support'] },
  agency: { price: 297, analyses: 100, features: ['White-label', 'API access', 'Team collaboration'] },
  enterprise: { price: 997, analyses: -1, features: ['Unlimited', 'Custom AI', 'Dedicated support'] }
}

export async function createCheckoutSession(planId: string, userId: string) {
  // Demo mode - return mock URL
  return `https://checkout.stripe.com/demo/${planId}/${userId}`
}
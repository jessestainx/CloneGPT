'use client'

import { useState } from 'react'
import { Check, Zap, Crown, Building } from 'lucide-react'

const plans = [
  {
    name: 'Explorer',
    price: 0,
    period: 'month',
    description: 'Perfect for trying out CloneGPT',
    features: [
      '3 app analyses per month',
      'Basic clone strategies',
      'Community support',
      'Public results'
    ],
    icon: Zap,
    color: 'gray',
    popular: false
  },
  {
    name: 'Founder',
    price: 97,
    period: 'month',
    description: 'For serious entrepreneurs',
    features: [
      '20 app analyses per month',
      'Advanced AI analysis',
      'MVP code generation',
      'Priority support',
      'Private results',
      'Financial projections'
    ],
    icon: Crown,
    color: 'indigo',
    popular: true
  },
  {
    name: 'Agency',
    price: 297,
    period: 'month',
    description: 'For agencies and teams',
    features: [
      '100 app analyses per month',
      'White-label reports',
      'Team collaboration',
      'API access',
      'Custom branding',
      'Bulk operations'
    ],
    icon: Building,
    color: 'purple',
    popular: false
  },
  {
    name: 'Enterprise',
    price: 997,
    period: 'month',
    description: 'For large organizations',
    features: [
      'Unlimited analyses',
      'Custom AI models',
      'Dedicated support',
      'SLA guarantee',
      'Custom integrations',
      'Advanced security'
    ],
    icon: Building,
    color: 'green',
    popular: false
  }
]

export default function PricingPage() {
  const [isAnnual, setIsAnnual] = useState(false)

  const handleCheckout = async (plan: string) => {
    if (plan === 'explorer') {
      window.location.href = '/auth/signup'
      return
    }

    try {
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan })
      })

      const { url } = await response.json()
      
      if (url.startsWith('http')) {
        window.location.href = url
      } else {
        // Demo mode
        alert(`Demo: Would redirect to ${plan} checkout`)
      }
    } catch (error) {
      console.error('Checkout error:', error)
      alert('Checkout failed. Please try again.')
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-7xl mx-auto px-4">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            Choose Your Plan
          </h1>
          <p className="text-xl text-gray-600 mb-8">
            Turn any app into a $35k/month opportunity
          </p>
          
          <div className="flex items-center justify-center space-x-4">
            <span className={`${!isAnnual ? 'text-gray-900' : 'text-gray-500'}`}>Monthly</span>
            <button
              onClick={() => setIsAnnual(!isAnnual)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                isAnnual ? 'bg-indigo-600' : 'bg-gray-200'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  isAnnual ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
            <span className={`${isAnnual ? 'text-gray-900' : 'text-gray-500'}`}>
              Annual <span className="text-green-600 text-sm">(Save 20%)</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {plans.map((plan) => {
            const Icon = plan.icon
            const price = isAnnual ? Math.floor(plan.price * 0.8) : plan.price
            
            return (
              <div
                key={plan.name}
                className={`relative bg-white rounded-2xl shadow-lg p-8 ${
                  plan.popular ? 'ring-2 ring-indigo-600' : ''
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                    <span className="bg-indigo-600 text-white px-4 py-1 rounded-full text-sm font-medium">
                      Most Popular
                    </span>
                  </div>
                )}

                <div className="text-center">
                  <div className={`inline-flex p-3 rounded-lg bg-${plan.color}-100 mb-4`}>
                    <Icon className={`h-6 w-6 text-${plan.color}-600`} />
                  </div>
                  
                  <h3 className="text-2xl font-bold text-gray-900 mb-2">{plan.name}</h3>
                  <p className="text-gray-600 mb-6">{plan.description}</p>
                  
                  <div className="mb-6">
                    <span className="text-4xl font-bold text-gray-900">
                      ${price}
                    </span>
                    <span className="text-gray-600">/{plan.period}</span>
                  </div>

                  <button
                    onClick={() => handleCheckout(plan.name.toLowerCase())}
                    className={`w-full py-3 px-4 rounded-lg font-medium transition-colors ${
                      plan.popular
                        ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                        : 'bg-gray-100 text-gray-900 hover:bg-gray-200'
                    }`}
                  >
                    {plan.price === 0 ? 'Get Started Free' : 'Start Free Trial'}
                  </button>
                </div>

                <ul className="mt-8 space-y-3">
                  {plan.features.map((feature, index) => (
                    <li key={index} className="flex items-start">
                      <Check className="h-5 w-5 text-green-500 mr-3 mt-0.5 flex-shrink-0" />
                      <span className="text-gray-700">{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>

        <div className="mt-16 text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">
            Trusted by 10,000+ entrepreneurs
          </h2>
          <p className="text-gray-600 mb-8">
            Join successful founders who've built $35k+/month businesses with CloneGPT
          </p>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            <div className="text-center">
              <div className="text-3xl font-bold text-indigo-600 mb-2">2,847</div>
              <div className="text-gray-600">Apps Analyzed</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-green-600 mb-2">$2.3M</div>
              <div className="text-gray-600">Revenue Generated</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-purple-600 mb-2">847</div>
              <div className="text-gray-600">MVPs Launched</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
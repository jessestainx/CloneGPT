'use client'

import { useState, useEffect } from 'react'
import { TrendingUp, DollarSign, Users, Target, Calendar, FileText } from 'lucide-react'

export default function InvestorDashboard() {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('overview')

  useEffect(() => {
    fetchInvestorData()
  }, [])

  const fetchInvestorData = async () => {
    try {
      const response = await fetch('/api/investor?type=dashboard')
      const investorData = await response.json()
      setData(investorData)
    } catch (error) {
      console.error('Failed to fetch investor data:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-500">Failed to load investor data</p>
      </div>
    )
  }

  const metrics = data.key_metrics

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Investor Dashboard</h1>
          <p className="text-gray-600 mt-2">CloneGPT Financial Performance & Metrics</p>
        </div>

        {/* Tabs */}
        <div className="mb-8">
          <div className="border-b border-gray-200">
            <nav className="-mb-px flex space-x-8">
              {[
                { id: 'overview', name: 'Overview', icon: TrendingUp },
                { id: 'financials', name: 'Financials', icon: DollarSign },
                { id: 'milestones', name: 'Milestones', icon: Target },
                { id: 'reports', name: 'Reports', icon: FileText }
              ].map((tab) => {
                const Icon = tab.icon
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center space-x-2 py-2 px-1 border-b-2 font-medium text-sm ${
                      activeTab === tab.id
                        ? 'border-indigo-500 text-indigo-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{tab.name}</span>
                  </button>
                )
              })}
            </nav>
          </div>
        </div>

        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Key Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="bg-white rounded-lg shadow p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-green-100 rounded-lg">
                    <DollarSign className="h-6 w-6 text-green-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">ARR</p>
                    <p className="text-2xl font-bold text-gray-900">
                      ${metrics.revenue.arr.toLocaleString()}
                    </p>
                    <p className="text-sm text-green-600">+{metrics.revenue.growth}% growth</p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <Users className="h-6 w-6 text-blue-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Paid Users</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {metrics.users.paid.toLocaleString()}
                    </p>
                    <p className="text-sm text-blue-600">{metrics.users.enterprise} enterprise</p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-purple-100 rounded-lg">
                    <TrendingUp className="h-6 w-6 text-purple-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">LTV/CAC</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {(metrics.unit_economics.ltv / metrics.unit_economics.cac).toFixed(1)}x
                    </p>
                    <p className="text-sm text-purple-600">{metrics.unit_economics.payback}mo payback</p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow p-6">
                <div className="flex items-center">
                  <div className="p-2 bg-orange-100 rounded-lg">
                    <Target className="h-6 w-6 text-orange-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Gross Margin</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {metrics.unit_economics.margin}%
                    </p>
                    <p className="text-sm text-orange-600">Industry leading</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Recent Updates */}
            <div className="bg-white rounded-lg shadow">
              <div className="p-6 border-b border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900">Recent Updates</h3>
              </div>
              <div className="p-6">
                <div className="space-y-4">
                  {data.recent_updates.map((update: any, index: number) => (
                    <div key={index} className="border-l-4 border-indigo-500 pl-4">
                      <h4 className="font-medium text-gray-900">{update.title}</h4>
                      <p className="text-sm text-gray-600">{update.date}</p>
                      <ul className="mt-2 space-y-1">
                        {update.highlights.slice(0, 3).map((highlight: string, i: number) => (
                          <li key={i} className="text-sm text-gray-700">• {highlight}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Financials Tab */}
        {activeTab === 'financials' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white rounded-lg shadow p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Revenue Metrics</h3>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">MRR</span>
                    <span className="font-semibold">${metrics.revenue.mrr.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">ARR</span>
                    <span className="font-semibold">${metrics.revenue.arr.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Growth Rate</span>
                    <span className="font-semibold text-green-600">+{metrics.revenue.growth}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Churn Rate</span>
                    <span className="font-semibold">{metrics.revenue.churn}%</span>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Unit Economics</h3>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">LTV</span>
                    <span className="font-semibold">${metrics.unit_economics.ltv.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">CAC</span>
                    <span className="font-semibold">${metrics.unit_economics.cac.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">LTV/CAC Ratio</span>
                    <span className="font-semibold text-green-600">
                      {(metrics.unit_economics.ltv / metrics.unit_economics.cac).toFixed(1)}x
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Payback Period</span>
                    <span className="font-semibold">{metrics.unit_economics.payback} months</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Milestones Tab */}
        {activeTab === 'milestones' && (
          <div className="bg-white rounded-lg shadow">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900">Upcoming Milestones</h3>
            </div>
            <div className="p-6">
              <div className="space-y-4">
                {data.upcoming_milestones.map((milestone: any, index: number) => (
                  <div key={index} className="flex items-center space-x-4 p-4 border rounded-lg">
                    <Calendar className="h-5 w-5 text-indigo-600" />
                    <div className="flex-1">
                      <h4 className="font-medium text-gray-900">{milestone.milestone}</h4>
                      <p className="text-sm text-gray-600">{milestone.date}</p>
                    </div>
                    <span className="px-2 py-1 bg-yellow-100 text-yellow-800 text-xs rounded-full">
                      Upcoming
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Reports Tab */}
        {activeTab === 'reports' && (
          <div className="bg-white rounded-lg shadow">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900">Available Reports</h3>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  { name: 'Monthly Report', description: 'Comprehensive monthly performance', type: 'monthly' },
                  { name: 'IPO Readiness', description: 'Assessment for public offering', type: 'ipo' },
                  { name: 'Compliance Report', description: 'Regulatory compliance status', type: 'compliance' }
                ].map((report, index) => (
                  <div key={index} className="border rounded-lg p-4">
                    <h4 className="font-medium text-gray-900">{report.name}</h4>
                    <p className="text-sm text-gray-600 mt-1">{report.description}</p>
                    <button className="mt-3 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">
                      Generate Report
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
export const demoAnalyses = [
  {
    id: 'demo-1',
    url: 'https://calendly.com',
    marketScore: 8.5,
    technicalScore: 9.2,
    businessScore: 8.8,
    recommendations: [
      'Focus on SMB market segment',
      'Implement AI-powered scheduling',
      'Add mobile-first design',
      'Freemium pricing strategy'
    ],
    codeGenerated: true,
    deploymentReady: true,
    timestamp: new Date().toISOString()
  },
  {
    id: 'demo-2', 
    url: 'https://notion.so',
    marketScore: 9.1,
    technicalScore: 8.7,
    businessScore: 9.3,
    recommendations: [
      'Target productivity market',
      'Block-based editor implementation',
      'Team collaboration features',
      'Enterprise pricing tiers'
    ],
    codeGenerated: true,
    deploymentReady: true,
    timestamp: new Date().toISOString()
  }
];

export const demoMetrics = {
  totalAnalyses: 1247,
  successfulClones: 892,
  revenue: 127500,
  conversionRate: 15.3,
  chartData: [
    { date: '2024-01', analyses: 45, revenue: 12000 },
    { date: '2024-02', analyses: 67, revenue: 18500 },
    { date: '2024-03', analyses: 89, revenue: 24000 },
    { date: '2024-04', analyses: 112, revenue: 31200 },
    { date: '2024-05', analyses: 134, revenue: 42800 }
  ]
};
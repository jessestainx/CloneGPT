'use client';

import { useState, useEffect } from 'react';

interface AnalyticsData {
  totalAnalyses: number;
  successfulClones: number;
  revenue: number;
  conversionRate: number;
}

export default function AnalyticsDashboard() {
  const [data, setData] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    fetch('/api/analytics')
      .then(res => res.json())
      .then(setData);
  }, []);

  if (!data) return <div>Loading...</div>;

  return (
    <div className="grid grid-cols-4 gap-4">
      <div className="bg-white p-4 rounded shadow">
        <h3>Total Analyses</h3>
        <p className="text-2xl font-bold">{data.totalAnalyses}</p>
      </div>
      <div className="bg-white p-4 rounded shadow">
        <h3>Successful Clones</h3>
        <p className="text-2xl font-bold">{data.successfulClones}</p>
      </div>
      <div className="bg-white p-4 rounded shadow">
        <h3>Revenue</h3>
        <p className="text-2xl font-bold">${data.revenue}</p>
      </div>
      <div className="bg-white p-4 rounded shadow">
        <h3>Conversion Rate</h3>
        <p className="text-2xl font-bold">{data.conversionRate}%</p>
      </div>
    </div>
  );
}
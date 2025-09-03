import React from 'react';
import { AppAnalysis } from '@/types/analysis';

interface AnalysisCardProps {
  analysis: AppAnalysis;
  onClick?: (analysis: AppAnalysis) => void;
}

export function AnalysisCard({ analysis, onClick }: AnalysisCardProps) {
  return (
    <div 
      className="bg-white rounded-lg shadow-lg p-6 max-w-2xl mx-auto cursor-pointer hover:shadow-xl transition-shadow"
      onClick={() => onClick?.(analysis)}
    >
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold">Analysis: {analysis.url}</h2>
        <div className="bg-blue-100 text-blue-800 px-3 py-1 rounded">
          Score: {analysis.score.toFixed(1)}/10
        </div>
      </div>

      {/* Market Overview */}
      <section className="mb-6">
        <h3 className="text-lg font-semibold mb-3">Market Overview</h3>
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-gray-50 p-4 rounded">
            <div className="text-sm text-gray-600">Market Size</div>
            <div className="text-lg font-medium">
              {analysis.marketSize}
            </div>
          </div>
          <div className="bg-gray-50 p-4 rounded">
            <div className="text-sm text-gray-600">Category</div>
            <div className="text-lg font-medium">
              {analysis.category}
            </div>
          </div>
          <div className="bg-gray-50 p-4 rounded">
            <div className="text-sm text-gray-600">Complexity</div>
            <div className="text-lg font-medium">
              {analysis.complexity}/10
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mb-6">
        <h3 className="text-lg font-semibold mb-3">Key Features</h3>
        <div className="space-y-2">
          {analysis.features.slice(0, 3).map((feature, index) => (
            <div key={index} className="flex justify-between items-center">
              <span className="text-gray-700">{feature.name}</span>
              <span className="text-sm text-gray-500">
                Complexity: {feature.complexity}/10
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Tech Stack */}
      <section className="mb-6">
        <h3 className="text-lg font-semibold mb-3">Tech Stack</h3>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="text-sm text-gray-600">Frontend</div>
            <div className="text-sm font-medium">{analysis.techStack.frontend}</div>
          </div>
          <div>
            <div className="text-sm text-gray-600">Backend</div>
            <div className="text-sm font-medium">{analysis.techStack.backend}</div>
          </div>
        </div>
      </section>

      {/* Opportunities */}
      <section className="mb-6">
        <h3 className="text-lg font-semibold mb-3">Opportunities</h3>
        <div className="space-y-2">
          {analysis.opportunities.slice(0, 3).map((opportunity, index) => (
            <div key={index} className="text-sm text-gray-700">
              • {opportunity}
            </div>
          ))}
        </div>
      </section>

      {/* Clone Strategy */}
      <section>
        <h3 className="text-lg font-semibold mb-3">Clone Strategy</h3>
        <div className="bg-green-50 p-4 rounded">
          <div className="font-medium text-green-800">{analysis.cloneStrategy.name}</div>
          <div className="text-sm text-green-700 mt-1">
            {analysis.cloneStrategy.description}
          </div>
          <div className="text-sm text-gray-600 mt-2">
            Time to Market: {analysis.timeToMarket}
          </div>
        </div>
      </section>
    </div>
  );
}
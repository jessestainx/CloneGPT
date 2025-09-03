'use client'

import { useState } from 'react'
import { Filter, Search, SlidersHorizontal } from 'lucide-react'

interface SearchFiltersProps {
  onFilter: (filters: any) => void
}

export default function SearchFilters({ onFilter }: SearchFiltersProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [filters, setFilters] = useState({
    category: '',
    minScore: 0,
    maxScore: 10,
    complexity: '',
    timeToMarket: ''
  })

  const categories = [
    'scheduling', 'design', 'productivity', 'marketing', 
    'ecommerce', 'communication', 'finance', 'education'
  ]

  const handleApply = () => {
    onFilter(filters)
    setIsOpen(false)
  }

  const handleReset = () => {
    const resetFilters = {
      category: '',
      minScore: 0,
      maxScore: 10,
      complexity: '',
      timeToMarket: ''
    }
    setFilters(resetFilters)
    onFilter(resetFilters)
  }

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center space-x-2 bg-white border border-gray-300 rounded-lg px-4 py-2 hover:bg-gray-50"
      >
        <SlidersHorizontal className="h-4 w-4" />
        <span>Filters</span>
      </button>

      {isOpen && (
        <div className="absolute top-12 right-0 bg-white border border-gray-200 rounded-lg shadow-lg p-6 w-80 z-10">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Category
              </label>
              <select
                value={filters.category}
                onChange={(e) => setFilters({...filters, category: e.target.value})}
                className="w-full border border-gray-300 rounded-lg px-3 py-2"
              >
                <option value="">All Categories</option>
                {categories.map(cat => (
                  <option key={cat} value={cat} className="capitalize">{cat}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Score Range
              </label>
              <div className="flex space-x-2">
                <input
                  type="number"
                  min="0"
                  max="10"
                  value={filters.minScore}
                  onChange={(e) => setFilters({...filters, minScore: Number(e.target.value)})}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  placeholder="Min"
                />
                <input
                  type="number"
                  min="0"
                  max="10"
                  value={filters.maxScore}
                  onChange={(e) => setFilters({...filters, maxScore: Number(e.target.value)})}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  placeholder="Max"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Complexity
              </label>
              <select
                value={filters.complexity}
                onChange={(e) => setFilters({...filters, complexity: e.target.value})}
                className="w-full border border-gray-300 rounded-lg px-3 py-2"
              >
                <option value="">Any Complexity</option>
                <option value="low">Low (1-3)</option>
                <option value="medium">Medium (4-7)</option>
                <option value="high">High (8-10)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Time to Market
              </label>
              <select
                value={filters.timeToMarket}
                onChange={(e) => setFilters({...filters, timeToMarket: e.target.value})}
                className="w-full border border-gray-300 rounded-lg px-3 py-2"
              >
                <option value="">Any Timeline</option>
                <option value="fast">Fast (1-4 weeks)</option>
                <option value="medium">Medium (1-3 months)</option>
                <option value="slow">Slow (3+ months)</option>
              </select>
            </div>

            <div className="flex space-x-2 pt-4">
              <button
                onClick={handleApply}
                className="flex-1 bg-indigo-600 text-white py-2 px-4 rounded-lg hover:bg-indigo-700"
              >
                Apply Filters
              </button>
              <button
                onClick={handleReset}
                className="flex-1 bg-gray-200 text-gray-900 py-2 px-4 rounded-lg hover:bg-gray-300"
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
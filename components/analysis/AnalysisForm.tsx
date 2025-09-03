'use client';

import { useState } from 'react';
import { CloneConfig } from '@/lib/clone-service';

interface AnalysisFormProps {
  onSubmit: (config: CloneConfig) => Promise<void>;
}

export function AnalysisForm({ onSubmit }: AnalysisFormProps) {
  const [url, setUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [customFeatures, setCustomFeatures] = useState<string[]>([]);
  const [pricing, setPricing] = useState({
    discount: 0,
    model: 'subscription' as const
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const config: CloneConfig = {
        targetUrl: url,
        customizations: {
          features: customFeatures,
          pricing: {
            discount: pricing.discount,
            model: pricing.model
          }
        }
      };

      await onSubmit(config);
    } catch (error) {
      console.error('Analysis failed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const addFeature = (feature: string) => {
    if (feature && !customFeatures.includes(feature)) {
      setCustomFeatures([...customFeatures, feature]);
    }
  };

  const removeFeature = (feature: string) => {
    setCustomFeatures(customFeatures.filter(f => f !== feature));
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl mx-auto p-6">
      <div className="mb-8">
        <h2 className="text-2xl font-bold mb-4">Analyze Any App</h2>
        <p className="text-gray-600">
          Enter the URL of any app to analyze its market potential and get a complete
          clone strategy.
        </p>
      </div>

      {/* URL Input */}
      <div className="mb-6">
        <label htmlFor="url" className="block text-sm font-medium text-gray-700 mb-2">
          Target URL
        </label>
        <input
          type="url"
          id="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com"
          className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
          required
        />
      </div>

      {/* Custom Features */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Custom Features
        </label>
        <div className="flex gap-2 mb-2">
          <input
            type="text"
            placeholder="Add a custom feature"
            className="flex-grow px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
            onKeyPress={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addFeature((e.target as HTMLInputElement).value);
                (e.target as HTMLInputElement).value = '';
              }
            }}
          />
          <button
            type="button"
            onClick={() => {
              const input = document.querySelector('input[type="text"]') as HTMLInputElement;
              addFeature(input.value);
              input.value = '';
            }}
            className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
          >
            Add
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {customFeatures.map((feature, index) => (
            <span
              key={index}
              className="inline-flex items-center px-3 py-1 bg-blue-100 text-blue-800 rounded"
            >
              {feature}
              <button
                type="button"
                onClick={() => removeFeature(feature)}
                className="ml-2 text-blue-600 hover:text-blue-800"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      </div>

      {/* Pricing Model */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Pricing Strategy
        </label>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-gray-600 mb-1">
              Discount (%)
            </label>
            <input
              type="number"
              min="0"
              max="100"
              value={pricing.discount}
              onChange={(e) => setPricing({ ...pricing, discount: Number(e.target.value) })}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">
              Pricing Model
            </label>
            <select
              value={pricing.model}
              onChange={(e) => setPricing({ ...pricing, model: e.target.value as any })}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="subscription">Subscription</option>
              <option value="one-time">One-time</option>
              <option value="usage-based">Usage-based</option>
            </select>
          </div>
        </div>
      </div>

      {/* Submit Button */}
      <button
        type="submit"
        disabled={isLoading || !url}
        className={`w-full py-3 rounded-lg text-white font-medium ${
          isLoading || !url
            ? 'bg-gray-400 cursor-not-allowed'
            : 'bg-blue-500 hover:bg-blue-600'
        }`}
      >
        {isLoading ? (
          <span className="flex items-center justify-center">
            <svg
              className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              ></circle>
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              ></path>
            </svg>
            Analyzing...
          </span>
        ) : (
          'Start Analysis'
        )}
      </button>
    </form>
  );
}

'use client'

import { useState } from 'react'
import { Copy, Check, Download, Eye, Code } from 'lucide-react'

interface CodePreviewProps {
  files: { path: string; content: string }[]
  projectName: string
}

export default function CodePreview({ files, projectName }: CodePreviewProps) {
  const [selectedFile, setSelectedFile] = useState(0)
  const [copied, setCopied] = useState(false)
  const [showPreview, setShowPreview] = useState(false)

  const copyToClipboard = async () => {
    await navigator.clipboard.writeText(files[selectedFile].content)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const downloadFiles = () => {
    files.forEach(file => {
      const blob = new Blob([file.content], { type: 'text/plain' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = file.path
      a.click()
      URL.revokeObjectURL(url)
    })
  }

  if (!showPreview) {
    return (
      <div className="bg-white rounded-lg shadow-lg p-6">
        <div className="text-center">
          <div className="bg-indigo-100 rounded-full p-4 w-16 h-16 mx-auto mb-4 flex items-center justify-center">
            <Code className="h-8 w-8 text-indigo-600" />
          </div>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">
            {projectName} Code Generated
          </h3>
          <p className="text-gray-600 mb-6">
            Your MVP is ready! {files.length} files generated with production-ready code.
          </p>
          <div className="space-x-4">
            <button
              onClick={() => setShowPreview(true)}
              className="inline-flex items-center space-x-2 bg-indigo-600 text-white px-6 py-3 rounded-lg hover:bg-indigo-700"
            >
              <Eye className="h-5 w-5" />
              <span>Preview Code</span>
            </button>
            <button
              onClick={downloadFiles}
              className="inline-flex items-center space-x-2 bg-gray-200 text-gray-900 px-6 py-3 rounded-lg hover:bg-gray-300"
            >
              <Download className="h-5 w-5" />
              <span>Download All</span>
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg shadow-lg overflow-hidden">
      <div className="border-b border-gray-200 p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">
            {projectName} - Code Preview
          </h3>
          <div className="flex space-x-2">
            <button
              onClick={copyToClipboard}
              className="inline-flex items-center space-x-2 bg-gray-100 text-gray-700 px-3 py-2 rounded-lg hover:bg-gray-200 text-sm"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? 'Copied!' : 'Copy'}</span>
            </button>
            <button
              onClick={downloadFiles}
              className="inline-flex items-center space-x-2 bg-indigo-600 text-white px-3 py-2 rounded-lg hover:bg-indigo-700 text-sm"
            >
              <Download className="h-4 w-4" />
              <span>Download</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex">
        {/* File List */}
        <div className="w-1/3 border-r border-gray-200 bg-gray-50">
          <div className="p-3 border-b border-gray-200">
            <h4 className="text-sm font-medium text-gray-700">Files ({files.length})</h4>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {files.map((file, index) => (
              <button
                key={index}
                onClick={() => setSelectedFile(index)}
                className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-100 ${
                  selectedFile === index ? 'bg-indigo-50 text-indigo-700 border-r-2 border-indigo-500' : 'text-gray-700'
                }`}
              >
                {file.path}
              </button>
            ))}
          </div>
        </div>

        {/* Code Content */}
        <div className="flex-1">
          <div className="p-3 border-b border-gray-200 bg-gray-50">
            <h4 className="text-sm font-medium text-gray-700">
              {files[selectedFile]?.path}
            </h4>
          </div>
          <div className="max-h-96 overflow-auto">
            <pre className="p-4 text-sm text-gray-800 bg-gray-50">
              <code>{files[selectedFile]?.content}</code>
            </pre>
          </div>
        </div>
      </div>

      <div className="border-t border-gray-200 p-4 bg-gray-50">
        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-600">
            <span className="font-medium">{files.length}</span> files ready for deployment
          </div>
          <button
            onClick={() => setShowPreview(false)}
            className="text-sm text-gray-500 hover:text-gray-700"
          >
            Hide Preview
          </button>
        </div>
      </div>
    </div>
  )
}
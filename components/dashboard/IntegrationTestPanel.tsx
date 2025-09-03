'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { 
  TestTube, 
  CheckCircle, 
  XCircle, 
  Clock, 
  RefreshCw,
  Play,
  AlertCircle,
  Info
} from 'lucide-react'
import { toast } from 'react-hot-toast'

interface TestResult {
  success: boolean
  message: string
  details?: any
  duration?: number
  timestamp: string
}

interface TestType {
  type: string
  description: string
}

interface IntegrationTestPanelProps {
  integration: string
  availableTests: TestType[]
  onRunTest: (integration: string, testType: string) => Promise<TestResult>
  isLoading?: boolean
}

export function IntegrationTestPanel({
  integration,
  availableTests,
  onRunTest,
  isLoading = false
}: IntegrationTestPanelProps) {
  const [selectedTest, setSelectedTest] = useState<string>(availableTests[0]?.type || '')
  const [isRunning, setIsRunning] = useState(false)
  const [testResults, setTestResults] = useState<TestResult[]>([])
  const [currentResult, setCurrentResult] = useState<TestResult | null>(null)

  const handleRunTest = async () => {
    if (!selectedTest) {
      toast.error('Please select a test to run')
      return
    }

    setIsRunning(true)
    setCurrentResult(null)

    try {
      const result = await onRunTest(integration, selectedTest)
      setCurrentResult(result)
      setTestResults(prev => [result, ...prev.slice(0, 9)]) // Keep last 10 results

      if (result.success) {
        toast.success(`Test passed: ${result.message}`)
      } else {
        toast.error(`Test failed: ${result.message}`)
      }
    } catch (error) {
      const errorResult: TestResult = {
        success: false,
        message: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString()
      }
      setCurrentResult(errorResult)
      setTestResults(prev => [errorResult, ...prev.slice(0, 9)])
      toast.error('Test failed with error')
    } finally {
      setIsRunning(false)
    }
  }

  const formatIntegrationName = (name: string) => {
    return name.charAt(0).toUpperCase() + name.slice(1)
  }

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp)
    return date.toLocaleString()
  }

  const formatDuration = (duration?: number) => {
    if (!duration) return 'N/A'
    if (duration < 1000) return `${duration}ms`
    return `${(duration / 1000).toFixed(2)}s`
  }

  const getTestDescription = (testType: string) => {
    const test = availableTests.find(t => t.type === testType)
    return test?.description || 'No description available'
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <TestTube className="h-5 w-5" />
          <span>{formatIntegrationName(integration)} Testing</span>
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Test Selection and Execution */}
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Select Test Type</label>
            <Select value={selectedTest} onValueChange={setSelectedTest}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a test to run" />
              </SelectTrigger>
              <SelectContent>
                {availableTests.map((test) => (
                  <SelectItem key={test.type} value={test.type}>
                    <div className="flex flex-col">
                      <span className="font-medium">{test.type}</span>
                      <span className="text-xs text-gray-500">{test.description}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedTest && (
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                <strong>{selectedTest}:</strong> {getTestDescription(selectedTest)}
              </AlertDescription>
            </Alert>
          )}

          <Button
            onClick={handleRunTest}
            disabled={!selectedTest || isRunning || isLoading}
            className="w-full"
          >
            {isRunning ? (
              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Play className="h-4 w-4 mr-2" />
            )}
            {isRunning ? 'Running Test...' : 'Run Test'}
          </Button>
        </div>

        {/* Current Test Result */}
        {currentResult && (
          <div className="space-y-4">
            <h3 className="font-medium">Latest Test Result</h3>
            <Alert className={
              currentResult.success 
                ? 'border-green-200 bg-green-50' 
                : 'border-red-200 bg-red-50'
            }>
              <div className="flex items-start space-x-3">
                {currentResult.success ? (
                  <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                ) : (
                  <XCircle className="h-5 w-5 text-red-600 mt-0.5" />
                )}
                <div className="flex-1 space-y-2">
                  <AlertDescription className={
                    currentResult.success ? 'text-green-800' : 'text-red-800'
                  }>
                    <strong>{currentResult.success ? 'Success' : 'Failed'}:</strong> {currentResult.message}
                  </AlertDescription>
                  
                  <div className="flex items-center space-x-4 text-xs">
                    <div className="flex items-center space-x-1">
                      <Clock className="h-3 w-3" />
                      <span>{formatTimestamp(currentResult.timestamp)}</span>
                    </div>
                    {currentResult.duration && (
                      <div className="flex items-center space-x-1">
                        <span>Duration: {formatDuration(currentResult.duration)}</span>
                      </div>
                    )}
                  </div>

                  {/* Test Details */}
                  {currentResult.details && (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-sm font-medium">
                        View Details
                      </summary>
                      <pre className="mt-2 p-2 bg-gray-100 rounded text-xs overflow-auto max-h-40">
                        {JSON.stringify(currentResult.details, null, 2)}
                      </pre>
                    </details>
                  )}
                </div>
              </div>
            </Alert>
          </div>
        )}

        {/* Test History */}
        {testResults.length > 0 && (
          <div className="space-y-4">
            <h3 className="font-medium">Test History</h3>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {testResults.map((result, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3 border rounded-lg"
                >
                  <div className="flex items-center space-x-3">
                    {result.success ? (
                      <CheckCircle className="h-4 w-4 text-green-500" />
                    ) : (
                      <XCircle className="h-4 w-4 text-red-500" />
                    )}
                    <div>
                      <p className="text-sm font-medium">
                        {result.success ? 'Passed' : 'Failed'}
                      </p>
                      <p className="text-xs text-gray-500">
                        {formatTimestamp(result.timestamp)}
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    {result.duration && (
                      <Badge variant="outline" className="text-xs">
                        {formatDuration(result.duration)}
                      </Badge>
                    )}
                    <Badge className={
                      result.success 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-red-100 text-red-800'
                    }>
                      {result.success ? 'Pass' : 'Fail'}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* No Tests Available */}
        {availableTests.length === 0 && (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              No tests are available for this integration.
            </AlertDescription>
          </Alert>
        )}

        {/* Test Information */}
        <div className="border-t pt-4">
          <h4 className="font-medium text-sm mb-2">Available Tests</h4>
          <div className="space-y-2">
            {availableTests.map((test) => (
              <div key={test.type} className="flex items-start space-x-2 text-sm">
                <Badge variant="outline" className="text-xs">
                  {test.type}
                </Badge>
                <span className="text-gray-600">{test.description}</span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// Component for running multiple tests at once
interface IntegrationTestSuiteProps {
  integration: string
  availableTests: TestType[]
  onRunTest: (integration: string, testType: string) => Promise<TestResult>
  onRunAllTests: (integration: string) => Promise<TestResult[]>
  isLoading?: boolean
}

export function IntegrationTestSuite({
  integration,
  availableTests,
  onRunTest,
  onRunAllTests,
  isLoading = false
}: IntegrationTestSuiteProps) {
  const [isRunningAll, setIsRunningAll] = useState(false)
  const [suiteResults, setSuiteResults] = useState<TestResult[]>([])

  const handleRunAllTests = async () => {
    setIsRunningAll(true)
    setSuiteResults([])

    try {
      const results = await onRunAllTests(integration)
      setSuiteResults(results)

      const passedTests = results.filter(r => r.success).length
      const totalTests = results.length

      if (passedTests === totalTests) {
        toast.success(`All tests passed (${passedTests}/${totalTests})`)
      } else {
        toast.error(`${totalTests - passedTests} tests failed (${passedTests}/${totalTests} passed)`)
      }
    } catch (error) {
      toast.error('Failed to run test suite')
    } finally {
      setIsRunningAll(false)
    }
  }

  const formatIntegrationName = (name: string) => {
    return name.charAt(0).toUpperCase() + name.slice(1)
  }

  const passedTests = suiteResults.filter(r => r.success).length
  const totalTests = suiteResults.length

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center space-x-2">
            <TestTube className="h-5 w-5" />
            <span>{formatIntegrationName(integration)} Test Suite</span>
          </CardTitle>
          {totalTests > 0 && (
            <Badge className={
              passedTests === totalTests 
                ? 'bg-green-100 text-green-800' 
                : 'bg-red-100 text-red-800'
            }>
              {passedTests}/{totalTests} Passed
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        <Button
          onClick={handleRunAllTests}
          disabled={isRunningAll || isLoading || availableTests.length === 0}
          className="w-full"
        >
          {isRunningAll ? (
            <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Play className="h-4 w-4 mr-2" />
          )}
          {isRunningAll ? 'Running All Tests...' : `Run All Tests (${availableTests.length})`}
        </Button>

        {/* Suite Results */}
        {suiteResults.length > 0 && (
          <div className="space-y-4">
            <h3 className="font-medium">Test Suite Results</h3>
            <div className="space-y-2">
              {suiteResults.map((result, index) => {
                const testType = availableTests[index]?.type || `Test ${index + 1}`
                return (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 border rounded-lg"
                  >
                    <div className="flex items-center space-x-3">
                      {result.success ? (
                        <CheckCircle className="h-4 w-4 text-green-500" />
                      ) : (
                        <XCircle className="h-4 w-4 text-red-500" />
                      )}
                      <div>
                        <p className="text-sm font-medium">{testType}</p>
                        <p className="text-xs text-gray-500">{result.message}</p>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      {result.duration && (
                        <Badge variant="outline" className="text-xs">
                          {formatDuration(result.duration)}
                        </Badge>
                      )}
                      <Badge className={
                        result.success 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-red-100 text-red-800'
                      }>
                        {result.success ? 'Pass' : 'Fail'}
                      </Badge>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function formatDuration(duration?: number) {
  if (!duration) return 'N/A'
  if (duration < 1000) return `${duration}ms`
  return `${(duration / 1000).toFixed(2)}s`
}
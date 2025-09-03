'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, CheckCircle, Mail, Send, Eye, TestTube, BarChart3 } from 'lucide-react';

interface EmailTemplate {
  id: string;
  name: string;
  variables: string[];
}

interface EmailPreview {
  id: string;
  templateId: string;
  variables: Record<string, any>;
  rendered: {
    subject: string;
    html: string;
    text: string;
  };
  recipient: string;
  createdAt: string;
}

interface TestScenario {
  name: string;
  description: string;
  templateId: string;
  variables: Record<string, any>;
  recipient: string;
  expectedOutcome: 'success' | 'failure';
}

interface DevStats {
  development: {
    totalPreviews: number;
    totalTestScenarios: number;
    sentEmails: number;
    recentActivity: Array<{
      type: 'preview' | 'test' | 'email';
      timestamp: string;
      details: string;
    }>;
  };
  sentEmails: {
    total: number;
    recent: Array<{
      messageId: string;
      to: string;
      subject: string;
      timestamp: string;
    }>;
  };
}

const EMAIL_TEMPLATES: EmailTemplate[] = [
  { id: 'welcome', name: 'Welcome Email', variables: ['name', 'dashboardUrl', 'supportEmail'] },
  { id: 'analysisComplete', name: 'Analysis Complete', variables: ['name', 'appName', 'score', 'category', 'timeToMarket', 'analysisUrl', 'generateUrl'] },
  { id: 'codeGenerated', name: 'Code Generated', variables: ['name', 'appName', 'framework', 'repoUrl', 'deployUrl', 'downloadUrl'] },
  { id: 'deploymentSuccess', name: 'Deployment Success', variables: ['name', 'appName', 'deployUrl', 'repoUrl', 'domain', 'buildTime'] },
  { id: 'deploymentFailed', name: 'Deployment Failed', variables: ['name', 'appName', 'error', 'supportUrl', 'repoUrl', 'retryUrl'] },
  { id: 'subscriptionWelcome', name: 'Subscription Welcome', variables: ['name', 'planName', 'features', 'billingAmount', 'nextBillingDate', 'dashboardUrl'] },
  { id: 'passwordReset', name: 'Password Reset', variables: ['name', 'resetUrl', 'expiresIn'] },
];

export default function EmailDevDashboard() {
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [variables, setVariables] = useState<Record<string, string>>({});
  const [recipient, setRecipient] = useState('test@example.com');
  const [previews, setPreviews] = useState<EmailPreview[]>([]);
  const [testScenarios, setTestScenarios] = useState<TestScenario[]>([]);
  const [devStats, setDevStats] = useState<DevStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    loadTestScenarios();
    loadPreviews();
    loadStats();
  }, []);

  const loadTestScenarios = async () => {
    try {
      const response = await fetch('/api/dev/email/test');
      const data = await response.json();
      if (data.success) {
        setTestScenarios(data.scenarios);
      }
    } catch (error) {
      console.error('Failed to load test scenarios:', error);
    }
  };

  const loadPreviews = async () => {
    try {
      const response = await fetch('/api/dev/email/preview');
      const data = await response.json();
      if (data.previews) {
        setPreviews(data.previews);
      }
    } catch (error) {
      console.error('Failed to load previews:', error);
    }
  };

  const loadStats = async () => {
    try {
      const response = await fetch('/api/dev/email/stats');
      const data = await response.json();
      if (data.success) {
        setDevStats(data.stats);
      }
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  };

  const handleVariableChange = (variable: string, value: string) => {
    setVariables(prev => ({ ...prev, [variable]: value }));
  };

  const createPreview = async () => {
    if (!selectedTemplate) {
      setMessage({ type: 'error', text: 'Please select a template' });
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/dev/email/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateId: selectedTemplate,
          variables,
          recipient,
        }),
      });

      const data = await response.json();
      if (data.success) {
        setMessage({ type: 'success', text: 'Preview created successfully' });
        loadPreviews();
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to create preview' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to create preview' });
    } finally {
      setLoading(false);
    }
  };

  const runTestScenario = async (scenarioName: string) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/dev/email/test?scenario=${encodeURIComponent(scenarioName)}`);
      const data = await response.json();
      if (data.success) {
        const result = data.result;
        setMessage({ 
          type: result.success ? 'success' : 'error', 
          text: result.success ? 'Test scenario passed' : `Test scenario failed: ${result.error}` 
        });
        loadStats();
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to run test scenario' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to run test scenario' });
    } finally {
      setLoading(false);
    }
  };

  const runAllTests = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/dev/email/test?scenario=all');
      const data = await response.json();
      if (data.success) {
        const { summary } = data;
        setMessage({ 
          type: summary.failed === 0 ? 'success' : 'error', 
          text: `Tests completed: ${summary.passed}/${summary.total} passed` 
        });
        loadStats();
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to run tests' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to run tests' });
    } finally {
      setLoading(false);
    }
  };

  const clearData = async (action: string) => {
    try {
      const response = await fetch(`/api/dev/email/stats?action=${action}`, {
        method: 'DELETE',
      });
      const data = await response.json();
      if (data.success) {
        setMessage({ type: 'success', text: data.message });
        loadPreviews();
        loadStats();
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to clear data' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to clear data' });
    }
  };

  const selectedTemplateData = EMAIL_TEMPLATES.find(t => t.id === selectedTemplate);

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-3xl font-bold mb-2">📧 Email Development Dashboard</h1>
        <p className="text-gray-600">Test and preview email templates in development mode</p>
      </div>

      {message && (
        <div className={`mb-4 p-4 rounded-lg flex items-center gap-2 ${
          message.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
        }`}>
          {message.type === 'success' ? <CheckCircle size={20} /> : <AlertCircle size={20} />}
          {message.text}
        </div>
      )}

      <Tabs defaultValue="preview" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="preview" className="flex items-center gap-2">
            <Eye size={16} />
            Preview
          </TabsTrigger>
          <TabsTrigger value="test" className="flex items-center gap-2">
            <TestTube size={16} />
            Test
          </TabsTrigger>
          <TabsTrigger value="sent" className="flex items-center gap-2">
            <Mail size={16} />
            Sent
          </TabsTrigger>
          <TabsTrigger value="stats" className="flex items-center gap-2">
            <BarChart3 size={16} />
            Stats
          </TabsTrigger>
        </TabsList>

        <TabsContent value="preview" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Create Email Preview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="template">Template</Label>
                  <Select value={selectedTemplate} onValueChange={setSelectedTemplate}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a template" />
                    </SelectTrigger>
                    <SelectContent>
                      {EMAIL_TEMPLATES.map(template => (
                        <SelectItem key={template.id} value={template.id}>
                          {template.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="recipient">Recipient</Label>
                  <Input
                    id="recipient"
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    placeholder="test@example.com"
                  />
                </div>
              </div>

              {selectedTemplateData && (
                <div className="space-y-3">
                  <Label>Template Variables</Label>
                  <div className="grid grid-cols-2 gap-3">
                    {selectedTemplateData.variables.map(variable => (
                      <div key={variable}>
                        <Label htmlFor={variable} className="text-sm">{variable}</Label>
                        <Input
                          id={variable}
                          value={variables[variable] || ''}
                          onChange={(e) => handleVariableChange(variable, e.target.value)}
                          placeholder={`Enter ${variable}`}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <Button onClick={createPreview} disabled={loading || !selectedTemplate}>
                <Eye className="mr-2" size={16} />
                Create Preview
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Previews</CardTitle>
            </CardHeader>
            <CardContent>
              {previews.length === 0 ? (
                <p className="text-gray-500">No previews created yet</p>
              ) : (
                <div className="space-y-3">
                  {previews.slice(0, 5).map(preview => (
                    <div key={preview.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <div className="font-medium">{preview.rendered.subject}</div>
                        <div className="text-sm text-gray-500">
                          {preview.templateId} • {preview.recipient} • {new Date(preview.createdAt).toLocaleString()}
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => window.open(`/api/dev/email/preview?id=${preview.id}&format=html`, '_blank')}
                      >
                        View
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="test" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                Test Scenarios
                <Button onClick={runAllTests} disabled={loading}>
                  <TestTube className="mr-2" size={16} />
                  Run All Tests
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {testScenarios.length === 0 ? (
                <p className="text-gray-500">No test scenarios available</p>
              ) : (
                <div className="space-y-3">
                  {testScenarios.map(scenario => (
                    <div key={scenario.name} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex-1">
                        <div className="font-medium">{scenario.name}</div>
                        <div className="text-sm text-gray-500 mb-2">{scenario.description}</div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">{scenario.templateId}</Badge>
                          <Badge variant={scenario.expectedOutcome === 'success' ? 'default' : 'destructive'}>
                            {scenario.expectedOutcome}
                          </Badge>
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => runTestScenario(scenario.name)}
                        disabled={loading}
                      >
                        <Send className="mr-2" size={14} />
                        Run Test
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sent" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                Sent Emails
                <Button variant="outline" onClick={() => clearData('clear-sent')}>
                  Clear Sent
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {devStats?.sentEmails.recent.length === 0 ? (
                <p className="text-gray-500">No emails sent yet</p>
              ) : (
                <div className="space-y-3">
                  {devStats?.sentEmails.recent.map(email => (
                    <div key={email.messageId} className="p-3 border rounded-lg">
                      <div className="font-medium">{email.subject}</div>
                      <div className="text-sm text-gray-500">
                        To: {email.to} • {new Date(email.timestamp).toLocaleString()}
                      </div>
                      <div className="text-xs text-gray-400 mt-1">
                        Message ID: {email.messageId}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="stats" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Previews</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{devStats?.development.totalPreviews || 0}</div>
                <p className="text-sm text-gray-500">Total previews created</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Test Scenarios</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{devStats?.development.totalTestScenarios || 0}</div>
                <p className="text-sm text-gray-500">Available test scenarios</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Sent Emails</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{devStats?.sentEmails.total || 0}</div>
                <p className="text-sm text-gray-500">Total emails sent</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                Recent Activity
                <Button variant="outline" onClick={() => clearData('clear-all')}>
                  Clear All Data
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {devStats?.development.recentActivity.length === 0 ? (
                <p className="text-gray-500">No recent activity</p>
              ) : (
                <div className="space-y-2">
                  {devStats?.development.recentActivity.map((activity, index) => (
                    <div key={index} className="flex items-center gap-3 p-2 rounded">
                      <Badge variant="outline">{activity.type}</Badge>
                      <span className="flex-1">{activity.details}</span>
                      <span className="text-sm text-gray-500">
                        {new Date(activity.timestamp).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
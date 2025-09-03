'use client';

import { useState, useCallback } from 'react';
import { Code, Rocket, Github, Download, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';

interface AnalysisResult {
  id: string;
  url: string;
  title: string;
  score: number;
  category: string;
  painPoints: string[];
  opportunities: string[];
  cloneStrategy: {
    name: string;
    positioning: string;
    pricing: string;
  };
  marketSize: string;
  complexity: number;
  timeToMarket: string;
  financialProjections: {
    developmentCost: string;
    monthlyRevenue: string;
    breakEven: string;
    roi: string;
  };
  techStack: {
    frontend: string;
    backend: string;
    database: string;
  };
  codeGenerated?: boolean;
  generatedCode?: any;
}

export default function CloneGenerator() {
  const [url, setUrl] = useState('');
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [deploying, setDeploying] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(0);
  const [step, setStep] = useState<'input' | 'analyzing' | 'analyzed' | 'generating' | 'generated' | 'deploying' | 'deployed'>('input');

  const validateUrl = useCallback((url: string): boolean => {
    try {
      new URL(url);
      return url.includes('http') || url.includes('https');
    } catch {
      return false;
    }
  }, []);

  const analyzeApp = async () => {
    if (!validateUrl(url)) {
      setError('Por favor, insira uma URL válida (ex: https://calendly.com)');
      return;
    }

    setError('');
    setLoading(true);
    setStep('analyzing');
    setProgress(0);

    // Simulate progress
    const progressInterval = setInterval(() => {
      setProgress(prev => Math.min(prev + Math.random() * 20, 90));
    }, 800);

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url })
      });

      if (!response.ok) {
        throw new Error('Falha na análise');
      }

      const data = await response.json();
      setAnalysis(data);
      setStep('analyzed');
      setProgress(100);
      
      // Auto-advance to generation after 2 seconds
      setTimeout(() => {
        if (data.score >= 7) {
          generateCode();
        }
      }, 2000);

    } catch (error) {
      setError('Erro na análise. Tente novamente.');
      setStep('input');
    } finally {
      clearInterval(progressInterval);
      setLoading(false);
    }
  };

  const generateCode = async () => {
    if (!analysis) return;
    
    setGenerating(true);
    setStep('generating');
    setProgress(0);

    const progressInterval = setInterval(() => {
      setProgress(prev => Math.min(prev + Math.random() * 15, 85));
    }, 1000);

    try {
      // Use mock mode if no valid analysis ID
      const payload = analysis.id && analysis.id.startsWith('analysis_') 
        ? { analysisId: analysis.id }
        : { mockMode: true, url: analysis.url };

      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error('Falha na geração de código');
      }

      const result = await response.json();
      
      setAnalysis({
        ...analysis,
        codeGenerated: true,
        generatedCode: result
      });
      
      setStep('generated');
      setProgress(100);

    } catch (error) {
      setError('Erro na geração de código');
      setStep('analyzed');
    } finally {
      clearInterval(progressInterval);
      setGenerating(false);
    }
  };

  const deployClone = async () => {
    if (!analysis) return;
    
    setDeploying(true);
    setStep('deploying');
    setProgress(0);

    const progressInterval = setInterval(() => {
      setProgress(prev => Math.min(prev + Math.random() * 10, 90));
    }, 1200);

    try {
      const response = await fetch('/api/auto-deploy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          analysisId: analysis.id,
          platform: 'vercel'
        })
      });

      if (!response.ok) {
        throw new Error('Falha no deploy');
      }

      const result = await response.json();
      setStep('deployed');
      setProgress(100);
      
      // Show success message
      alert(`🚀 Deploy realizado com sucesso!\nURL: ${result.deployUrl}`);

    } catch (error) {
      setError('Erro no deploy automático');
      setStep('generated');
    } finally {
      clearInterval(progressInterval);
      setDeploying(false);
    }
  };

  const resetFlow = () => {
    setUrl('');
    setAnalysis(null);
    setError('');
    setProgress(0);
    setStep('input');
  };

  const getStepIcon = (currentStep: string, targetStep: string) => {
    if (currentStep === targetStep) {
      return <Loader2 className="h-5 w-5 animate-spin text-blue-600" />;
    }
    if (step === 'deployed' || ['analyzed', 'generated', 'deployed'].includes(targetStep)) {
      return <CheckCircle className="h-5 w-5 text-green-600" />;
    }
    return <div className="h-5 w-5 rounded-full border-2 border-gray-300" />;
  };

  const getStepStatus = (targetStep: string) => {
    const stepOrder = ['input', 'analyzing', 'analyzed', 'generating', 'generated', 'deploying', 'deployed'];
    const currentIndex = stepOrder.indexOf(step);
    const targetIndex = stepOrder.indexOf(targetStep);
    
    if (currentIndex > targetIndex) return 'completed';
    if (currentIndex === targetIndex) return 'current';
    return 'pending';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-indigo-900">
      <div className="max-w-6xl mx-auto p-6">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-6xl font-bold text-white mb-4 text-shadow-lg">
            🚀 CloneGPT - AI Clone Factory
          </h1>
          <p className="text-xl text-white/90 mb-8 max-w-3xl mx-auto">
            Transforme qualquer app em uma oportunidade de $35k/mês em 72 horas com IA avançada
          </p>
        </div>

        {/* Progress Steps */}
        <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-6 mb-8">
          <div className="flex items-center justify-between mb-6">
            {['input', 'analyzing', 'analyzed', 'generating', 'generated', 'deploying', 'deployed'].map((stepName, index) => (
              <div key={stepName} className="flex items-center">
                <div className="flex items-center justify-center">
                  {getStepIcon(step, stepName)}
                </div>
                {index < 6 && (
                  <div className={`h-0.5 w-16 mx-2 ${
                    getStepStatus(stepName) === 'completed' ? 'bg-green-500' : 'bg-gray-400'
                  }`} />
                )}
              </div>
            ))}
          </div>
          
          <div className="flex justify-between text-xs text-white/80">
            <span>URL Input</span>
            <span>Analysis</span>
            <span>Strategy</span>
            <span>Code Gen</span>
            <span>Ready</span>
            <span>Deploy</span>
            <span>Live</span>
          </div>
        </div>

        {/* Main Content */}
        <div className="bg-white rounded-2xl shadow-2xl p-8">
          {/* Input Section */}
          {step === 'input' && (
            <div className="text-center">
              <h2 className="text-3xl font-bold text-gray-900 mb-6">
                Qual app você quer clonar hoje?
              </h2>
              <div className="max-w-2xl mx-auto">
                <div className="flex gap-4 mb-6">
                  <input
                    type="url"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://calendly.com"
                    className="flex-1 border-2 border-gray-200 rounded-xl px-6 py-4 text-lg focus:border-indigo-500 focus:outline-none transition-colors"
                    onKeyPress={(e) => e.key === 'Enter' && analyzeApp()}
                  />
                  <button
                    onClick={analyzeApp}
                    disabled={!url.trim()}
                    className="bg-indigo-600 text-white px-8 py-4 rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-semibold text-lg"
                  >
                    🔍 Analisar
                  </button>
                </div>
                
                {error && (
                  <div className="flex items-center justify-center text-red-600 mb-4">
                    <AlertCircle className="h-5 w-5 mr-2" />
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-gray-600">
                  <div className="bg-gray-50 rounded-lg p-4">
                    <div className="text-2xl mb-2">⚡</div>
                    <div className="font-semibold">Análise Rápida</div>
                    <div>30 segundos para insights completos</div>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <div className="text-2xl mb-2">🎯</div>
                    <div className="font-semibold">Estratégia Clara</div>
                    <div>Roadmap detalhado para execução</div>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <div className="text-2xl mb-2">💻</div>
                    <div className="font-semibold">Código Pronto</div>
                    <div>MVP funcional em minutos</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Analysis Section */}
          {step === 'analyzing' && (
            <div className="text-center">
              <div className="mb-6">
                <div className="animate-spin rounded-full h-20 w-20 border-b-4 border-indigo-600 mx-auto mb-4"></div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Analisando {new URL(url).hostname}</h2>
                <p className="text-gray-600">Nossa IA está estudando o app...</p>
              </div>
              
              <div className="max-w-md mx-auto">
                <div className="bg-gray-100 rounded-full h-3 mb-4">
                  <div 
                    className="bg-indigo-600 h-3 rounded-full transition-all duration-500"
                    style={{ width: `${progress}%` }}
                  ></div>
                </div>
                <p className="text-sm text-gray-600">{Math.round(progress)}% completo</p>
              </div>

              <div className="mt-8 space-y-3 text-sm text-gray-600">
                <div className="flex items-center justify-center">
                  <span className="mr-2">🔍</span>
                  <span>Scraping website content...</span>
                </div>
                <div className="flex items-center justify-center">
                  <span className="mr-2">🧠</span>
                  <span>AI analyzing features & pricing...</span>
                </div>
                <div className="flex items-center justify-center">
                  <span className="mr-2">📊</span>
                  <span>Researching market opportunities...</span>
                </div>
                <div className="flex items-center justify-center">
                  <span className="mr-2">💡</span>
                  <span>Generating clone strategy...</span>
                </div>
                <div className="flex items-center justify-center">
                  <span className="mr-2">📈</span>
                  <span>Calculating financial projections...</span>
                </div>
              </div>
            </div>
          )}

          {/* Analysis Results */}
          {step === 'analyzed' && analysis && (
            <div className="space-y-6">
              <div className="text-center mb-8">
                <h2 className="text-3xl font-bold text-gray-900 mb-2">
                  🎯 Análise Completa: {analysis.title}
                </h2>
                <p className="text-gray-600">Score de oportunidade: <span className="font-bold text-2xl text-indigo-600">{analysis.score}/10</span></p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl p-6 border border-green-200">
                  <h3 className="text-xl font-semibold text-green-800 mb-4 flex items-center">
                    <CheckCircle className="h-5 w-5 mr-2" />
                    Oportunidades Identificadas
                  </h3>
                  <ul className="space-y-2">
                    {analysis.opportunities.map((item, i) => (
                      <li key={i} className="flex items-start">
                        <span className="text-green-600 mr-2">✓</span>
                        <span className="text-green-700">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-6 border border-blue-200">
                  <h3 className="text-xl font-semibold text-blue-800 mb-4 flex items-center">
                    <Rocket className="h-5 w-5 mr-2" />
                    Estratégia de Clone
                  </h3>
                  <div className="space-y-3">
                    <div>
                      <span className="font-semibold text-blue-700">Nome:</span>
                      <span className="ml-2 text-blue-600">{analysis.cloneStrategy.name}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-blue-700">Posicionamento:</span>
                      <p className="text-blue-600 mt-1">{analysis.cloneStrategy.positioning}</p>
                    </div>
                    <div>
                      <span className="font-semibold text-blue-700">Preço:</span>
                      <span className="ml-2 text-blue-600">{analysis.cloneStrategy.pricing}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white border border-gray-200 rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-indigo-600 mb-1">{analysis.marketSize}</div>
                  <div className="text-sm text-gray-600">Tamanho do Mercado</div>
                </div>
                <div className="bg-white border border-gray-200 rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-purple-600 mb-1">{analysis.timeToMarket}</div>
                  <div className="text-sm text-gray-600">Tempo para Mercado</div>
                </div>
                <div className="bg-white border border-gray-200 rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-green-600 mb-1">{analysis.financialProjections.roi}</div>
                  <div className="text-sm text-gray-600">ROI Esperado</div>
                </div>
              </div>

              <div className="text-center">
                <button
                  onClick={generateCode}
                  className="bg-green-600 text-white px-8 py-4 rounded-xl hover:bg-green-700 transition-colors font-semibold text-lg"
                >
                  🚀 Gerar Código MVP
                </button>
                <button
                  onClick={resetFlow}
                  className="ml-4 bg-gray-500 text-white px-6 py-4 rounded-xl hover:bg-gray-600 transition-colors"
                >
                  Nova Análise
                </button>
              </div>
            </div>
          )}

          {/* Code Generation */}
          {step === 'generating' && (
            <div className="text-center">
              <div className="mb-6">
                <div className="animate-spin rounded-full h-20 w-20 border-b-4 border-green-600 mx-auto mb-4"></div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Gerando Código MVP</h2>
                <p className="text-gray-600">Nossa IA está criando seu clone...</p>
              </div>
              
              <div className="max-w-md mx-auto">
                <div className="bg-gray-100 rounded-full h-3 mb-4">
                  <div 
                    className="bg-green-600 h-3 rounded-full transition-all duration-500"
                    style={{ width: `${progress}%` }}
                  ></div>
                </div>
                <p className="text-sm text-gray-600">{Math.round(progress)}% completo</p>
              </div>

              <div className="mt-8 space-y-3 text-sm text-gray-600">
                <div className="flex items-center justify-center">
                  <span className="mr-2">🏗️</span>
                  <span>Building project structure...</span>
                </div>
                <div className="flex items-center justify-center">
                  <span className="mr-2">⚙️</span>
                  <span>Configuring dependencies...</span>
                </div>
                <div className="flex items-center justify-center">
                  <span className="mr-2">💻</span>
                  <span>Generating React components...</span>
                </div>
                <div className="flex items-center justify-center">
                  <span className="mr-2">🔧</span>
                  <span>Setting up API routes...</span>
                </div>
                <div className="flex items-center justify-center">
                  <span className="mr-2">🎨</span>
                  <span>Applying UI/UX patterns...</span>
                </div>
              </div>
            </div>
          )}

          {/* Generated Code */}
          {step === 'generated' && analysis && (
            <div className="space-y-6">
              <div className="text-center mb-8">
                <h2 className="text-3xl font-bold text-gray-900 mb-2">
                  🎉 Código MVP Gerado!
                </h2>
                <p className="text-gray-600">Seu clone está pronto para deploy</p>
              </div>

              <div className="bg-gray-900 rounded-xl p-6 text-green-400 font-mono text-sm overflow-x-auto">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-white">📁 {analysis.cloneStrategy.name}</span>
                  <div className="flex space-x-2">
                    <span className="px-2 py-1 bg-green-600 text-white text-xs rounded">✓ Next.js</span>
                    <span className="px-2 py-1 bg-blue-600 text-white text-xs rounded">✓ TypeScript</span>
                    <span className="px-2 py-1 bg-purple-600 text-white text-xs rounded">✓ Tailwind</span>
                  </div>
                </div>
                <pre className="text-xs">
{`├── components/
│   ├── Header.tsx
│   ├── Dashboard.tsx
│   └── Forms.tsx
├── pages/
│   ├── index.tsx
│   ├── dashboard.tsx
│   └── api/
├── styles/
│   └── globals.css
├── package.json
└── README.md`}
                </pre>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-gray-200 rounded-lg p-6">
                  <h3 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                    <Github className="h-5 w-5 mr-2" />
                    Repositório Git
                  </h3>
                  <p className="text-gray-600 mb-4">Clone o repositório e comece a desenvolver:</p>
                  <div className="bg-gray-100 rounded-lg p-3 font-mono text-sm">
                    git clone https://github.com/clonegpt/{analysis.cloneStrategy.name.toLowerCase()}.git
                  </div>
                </div>

                <div className="bg-white border border-gray-200 rounded-lg p-6">
                  <h3 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                    <Download className="h-5 w-5 mr-2" />
                    Download ZIP
                  </h3>
                  <p className="text-gray-600 mb-4">Baixe o código completo como arquivo ZIP:</p>
                  <button className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors">
                    📦 Download MVP
                  </button>
                </div>
              </div>

              <div className="text-center">
                <button
                  onClick={deployClone}
                  className="bg-purple-600 text-white px-8 py-4 rounded-xl hover:bg-purple-700 transition-colors font-semibold text-lg"
                >
                  🚀 Deploy Automático
                </button>
                <button
                  onClick={resetFlow}
                  className="ml-4 bg-gray-500 text-white px-6 py-4 rounded-xl hover:bg-gray-600 transition-colors"
                >
                  Nova Análise
                </button>
              </div>
            </div>
          )}

          {/* Deploying */}
          {step === 'deploying' && (
            <div className="text-center">
              <div className="mb-6">
                <div className="animate-spin rounded-full h-20 w-20 border-b-4 border-purple-600 mx-auto mb-4"></div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Deploy em Andamento</h2>
                <p className="text-gray-600">Configurando infraestrutura na nuvem...</p>
              </div>
              
              <div className="max-w-md mx-auto">
                <div className="bg-gray-100 rounded-full h-3 mb-4">
                  <div 
                    className="bg-purple-600 h-3 rounded-full transition-all duration-500"
                    style={{ width: `${progress}%` }}
                  ></div>
                </div>
                <p className="text-sm text-gray-600">{Math.round(progress)}% completo</p>
              </div>

              <div className="mt-8 space-y-3 text-sm text-gray-600">
                <div className="flex items-center justify-center">
                  <span className="mr-2">☁️</span>
                  <span>Provisioning cloud resources...</span>
                </div>
                <div className="flex items-center justify-center">
                  <span className="mr-2">🔧</span>
                  <span>Configuring environment...</span>
                </div>
                <div className="flex items-center justify-center">
                  <span className="mr-2">📦</span>
                  <span>Building and deploying...</span>
                </div>
                <div className="flex items-center justify-center">
                  <span className="mr-2">🌐</span>
                  <span>Setting up domain and SSL...</span>
                </div>
                <div className="flex items-center justify-center">
                  <span className="mr-2">✅</span>
                  <span>Finalizing deployment...</span>
                </div>
              </div>
            </div>
          )}

          {/* Deployed */}
          {step === 'deployed' && (
            <div className="text-center space-y-6">
              <div className="mb-8">
                <div className="text-6xl mb-4">🎉</div>
                <h2 className="text-3xl font-bold text-gray-900 mb-2">
                  Deploy Realizado com Sucesso!
                </h2>
                <p className="text-gray-600">Seu clone está rodando na nuvem</p>
              </div>

              <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl p-8 border border-green-200">
                <h3 className="text-xl font-semibold text-green-800 mb-4">
                  🚀 {analysis?.cloneStrategy.name} está online!
                </h3>
                <div className="space-y-3 text-green-700">
                  <p><strong>URL:</strong> https://{analysis?.cloneStrategy.name.toLowerCase()}.vercel.app</p>
                  <p><strong>Status:</strong> ✅ Ativo e funcionando</p>
                  <p><strong>Próximo passo:</strong> Personalize e lance no mercado!</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white border border-gray-200 rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-green-600 mb-1">72h</div>
                  <div className="text-sm text-gray-600">Tempo Total</div>
                </div>
                <div className="bg-white border border-gray-200 rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-blue-600 mb-1">$35k</div>
                  <div className="text-sm text-gray-600">Potencial MRR</div>
                </div>
                <div className="bg-white border border-gray-200 rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-purple-600 mb-1">500%</div>
                  <div className="text-sm text-gray-600">ROI Esperado</div>
                </div>
              </div>

              <div className="space-y-4">
                <button
                  onClick={() => window.open(`https://${analysis?.cloneStrategy.name.toLowerCase()}.vercel.app`, '_blank')}
                  className="bg-green-600 text-white px-8 py-4 rounded-xl hover:bg-green-700 transition-colors font-semibold text-lg"
                >
                  🌐 Visitar App
                </button>
                <button
                  onClick={resetFlow}
                  className="block mx-auto bg-indigo-600 text-white px-6 py-3 rounded-xl hover:bg-indigo-700 transition-colors"
                >
                  🔄 Nova Análise
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
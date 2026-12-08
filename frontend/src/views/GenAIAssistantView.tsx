import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import type { SimulationResults, AIAlert } from '../types';
import { askAIAssistant } from '../api';
import {
  Bot,
  Loader2,
  Send,
  Cpu,
  HelpCircle,
} from 'lucide-react';

interface GenAIAssistantViewProps {
  currentResults: SimulationResults | null;
  aiAlert: AIAlert;
  leakNodeId: string | null;
  currentTimestep: number;
  temperature: number;
  isWeekend: number;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  timestamp: string;
  content: string;
  modelUsed?: string;
  structuredAdvisory?: {
    severity: 'NORMAL' | 'ELEVATED' | 'CRITICAL';
    rootCause: string;
    steps: string[];
    advisoryText: string;
  };
}

const QUICK_PROMPTS = [
  'Analyze current network anomaly and recommend emergency crew actions',
  'Explain why Junction pressures dropped during this hour',
  'Evaluate tomorrow\'s 36°C heatwave pumping schedule for Tank 2',
  'Formulate valve throttling plan to isolate leak without cutting residential supply',
];

export const GenAIAssistantView: React.FC<GenAIAssistantViewProps> = ({
  currentResults,
  aiAlert,
  leakNodeId,
  currentTimestep,
  temperature,
  isWeekend,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      timestamp: '12:00:00',
      modelUsed: 'Google Gemini 2.5 Flash / Expert Fallback',
      content:
        'HydroTwin GenAI Assistant online. I am continuously monitoring WNTR physical simulations, Random Forest leak alerts, and Chennai DMA demand forecasts. How can I assist you with network operations today?',
    },
  ]);
  const [inputQuery, setInputQuery] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  const handleSendPrompt = async (promptText: string) => {
    if (!promptText.trim()) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      timestamp: `${currentTimestep.toString().padStart(2, '0')}:00:00`,
      content: promptText,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputQuery('');
    setIsGenerating(true);

    try {
      // Extract current junction pressures for telemetry injection
      const currentP: Record<string, number> = {};
      const junctions = ['10', '11', '12', '13', '21', '22', '23', '31', '32'];
      junctions.forEach((j) => {
        currentP[j] = currentResults?.pressures[j]?.[currentTimestep] ?? 80.0;
      });

      const response = await askAIAssistant({
        prompt: promptText,
        current_timestep: currentTimestep,
        temperature: temperature,
        is_weekend: isWeekend,
        leak_node_id: leakNodeId,
        current_pressures: currentP,
        ai_alert: aiAlert,
        risk_assessment: currentResults?.risk_assessment,
        disambiguation: currentResults?.disambiguation,
      });

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'assistant',
        timestamp: `${currentTimestep.toString().padStart(2, '0')}:00:02`,
        content: response.response_text,
        modelUsed: response.model_used,
        structuredAdvisory: response.structured_advisory
          ? {
              severity: response.structured_advisory.severity,
              rootCause: response.structured_advisory.rootCause,
              steps: response.structured_advisory.steps,
              advisoryText: response.structured_advisory.advisoryText,
            }
          : undefined,
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: any) {
      console.error('GenAI Assistant error:', err);
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: 'assistant',
          timestamp: `${currentTimestep.toString().padStart(2, '0')}:00:02`,
          content: `### Assistant Communication Notice\n\nCould not connect to the GenAI decision support service. Please ensure the backend is running on port 8000.`,
        },
      ]);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Column: Live Context & Chat Transcript (8 Cols) */}
      <div className="lg:col-span-8 flex flex-col gap-4">
        {/* Real-Time Digital Twin Context Ribbon */}
        <div className="bg-ink-2 rounded-xl border border-line p-4 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-md bg-ink-3 text-fg-2 border border-line">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-medium text-fg flex items-center gap-2">
                HydroTwin GenAI Decision Support
                <span className="text-[11px] px-2 py-0.5 rounded text-fg-3 font-mono">
                  Google Gemini 3.6 Flash / Expert Fallback
                </span>
              </h2>
              <p className="text-[11px] text-fg-2">
                Ground-truth physical context injected directly from WNTR & ML inference engines
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 font-mono text-[11px]">
            <span className="px-2 py-1 rounded-md bg-ink-1 border border-line text-fg-2">
              Hour: <span className="text-fg font-medium">{currentTimestep}:00</span>
            </span>
            <span className="px-2 py-1 rounded-md bg-ink-1 border border-line text-fg-2">
              Temp: <span className="text-fg font-medium">{temperature}°C</span> ({isWeekend ? 'Weekend' : 'Weekday'})
            </span>
            <span
              className={`px-2 py-1 rounded-md border font-medium ${
                leakNodeId
                  ? 'bg-breach/10 text-breach border-breach/30'
                  : 'bg-ok/10 text-ok border-ok/30'
              }`}
            >
              {leakNodeId ? `LEAK @ J${leakNodeId}` : 'NOMINAL'}
            </span>
          </div>
        </div>

        {/* Chat Transcript Window */}
        <div className="bg-ink-2 rounded-xl border border-line p-5 flex flex-col h-[520px] overflow-hidden">
          <div className="flex-1 overflow-y-auto space-y-4 pr-2">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-3 ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.sender === 'assistant' && (
                  <div className="w-8 h-8 rounded-md bg-ink-3 border border-line flex items-center justify-center text-fg-2 shrink-0">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-lg p-4 text-xs leading-relaxed ${
                    m.sender === 'user'
                      ? 'bg-ink-3 border border-line-2 text-fg rounded-br-sm'
                      : 'bg-ink-1 border border-line text-fg rounded-bl-sm'
                  }`}
                >
                  {m.sender === 'assistant' && (
                    <div className="mb-3 flex items-center justify-between gap-2 flex-wrap">
                      {m.modelUsed && (
                        <span className="text-[11px] px-2 py-0.5 rounded text-fg-3 font-mono inline-flex items-center gap-1">
                          {m.modelUsed}
                        </span>
                      )}
                      {m.structuredAdvisory && (
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded font-medium font-mono ${
                            m.structuredAdvisory.severity === 'CRITICAL'
                              ? 'bg-breach/10 text-breach border border-breach/30'
                              : m.structuredAdvisory.severity === 'ELEVATED'
                              ? 'bg-surge/10 text-surge border border-surge/30'
                              : 'bg-ok/10 text-ok border border-ok/30'
                          }`}
                        >
                          STATUS: {m.structuredAdvisory.severity}
                        </span>
                      )}
                    </div>
                  )}

                  {m.sender === 'user' ? (
                    <div className="whitespace-pre-wrap">{m.content}</div>
                  ) : (
                    <div className="space-y-1.5 text-fg">
                      <ReactMarkdown
                        components={{
                          h1: ({ ...props }) => (
                            <h1 className="text-sm font-medium text-fg border-b border-line pb-1 mt-3 mb-2" {...props} />
                          ),
                          h2: ({ ...props }) => (
                            <h2 className="text-xs font-medium text-fg mt-2.5 mb-1.5" {...props} />
                          ),
                          h3: ({ ...props }) => (
                            <h3 className="text-xs font-medium text-fg-2 mt-2 mb-1" {...props} />
                          ),
                          h4: ({ ...props }) => (
                            <h4 className="text-[11px] font-medium text-fg-2 mt-1.5 mb-0.5" {...props} />
                          ),
                          p: ({ ...props }) => (
                            <p className="text-xs text-fg leading-relaxed mb-2" {...props} />
                          ),
                          ul: ({ ...props }) => (
                            <ul className="list-disc list-outside ml-4 space-y-1 my-1.5 text-xs text-fg-2" {...props} />
                          ),
                          ol: ({ ...props }) => (
                            <ol className="list-decimal list-outside ml-4 space-y-1 my-1.5 text-xs text-fg-2" {...props} />
                          ),
                          li: ({ ...props }) => (
                            <li className="text-xs text-fg leading-relaxed" {...props} />
                          ),
                          strong: ({ ...props }) => (
                            <strong className="font-medium text-fg" {...props} />
                          ),
                          hr: () => <hr className="border-line my-2" />,
                          code: ({ ...props }) => (
                            <code className="bg-ink-3 text-fg px-1 py-0.5 rounded font-mono text-[11px]" {...props} />
                          ),
                        }}
                      >
                        {m.content}
                      </ReactMarkdown>
                    </div>
                  )}

                  <span className="text-[11px] opacity-60 block text-right mt-1 font-mono">
                    {m.timestamp}
                  </span>
                </div>
              </div>
            ))}

            {isGenerating && (
              <div className="flex gap-3 justify-start items-center text-xs text-fg-2">
                <div className="w-8 h-8 rounded-md bg-ink-3 border border-line flex items-center justify-center text-fg-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                </div>
                <span>Analyzing WNTR network state and formulating optimal advisory...</span>
              </div>
            )}
          </div>

          {/* Prompt Input Form */}
          <div className="mt-4 pt-3 border-t border-line">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendPrompt(inputQuery);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={inputQuery}
                onChange={(e) => setInputQuery(e.target.value)}
                placeholder="Ask the AI operator assistant anything about current network status, leaks, or pumping..."
                className="flex-1 bg-ink-1 border border-line rounded-md px-4 py-2.5 text-xs text-fg placeholder:text-fg-3 focus:outline-none focus:border-accent/50"
              />
              <button
                type="submit"
                disabled={isGenerating || !inputQuery.trim()}
                className="px-4 py-2.5 rounded-md bg-accent hover:bg-accent/90 disabled:opacity-50 text-ink-0 text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span>Send</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Right Column: Suggested Inquiries & Diagnostic Telemetry (4 Cols) */}
      <div className="lg:col-span-4 flex flex-col gap-4">
        {/* Suggested Queries */}
        <div className="bg-ink-2 rounded-xl border border-line p-5 flex flex-col gap-3">
          <div className="flex items-center gap-2 text-fg text-xs font-medium">
            <HelpCircle className="w-4 h-4 text-fg-2" />
            <span>Suggested Inquiries</span>
          </div>

          <div className="flex flex-col gap-2">
            {QUICK_PROMPTS.map((q, idx) => (
              <button
                key={idx}
                onClick={() => handleSendPrompt(q)}
                disabled={isGenerating}
                className="p-3 rounded-md bg-ink-1 hover:bg-ink-3 border border-line text-left text-xs text-fg-2 hover:text-fg transition-colors cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Live Context Card */}
        <div className="bg-ink-2 rounded-xl border border-line p-5 flex flex-col gap-3 text-xs">
          <div className="flex items-center gap-2 text-fg font-medium">
            <Cpu className="w-4 h-4 text-fg-2" />
            <span>Injected AI Context Vector</span>
          </div>

          <div className="space-y-2 font-mono text-[11px]">
            <div className="p-3 rounded-md bg-ink-1 border border-line flex items-center justify-between">
              <span className="text-fg-2">Leak ML Probability:</span>
              <span
                className={`font-medium ${
                  aiAlert.isLeakDetected ? 'text-breach' : 'text-fg'
                }`}
              >
                {(aiAlert.probability * 100).toFixed(1)}%
              </span>
            </div>

            <div className="p-3 rounded-md bg-ink-1 border border-line flex items-center justify-between">
              <span className="text-fg-2">Active Node Breach:</span>
              <span className="font-medium text-fg">
                {leakNodeId ? `Junction J${leakNodeId}` : 'None'}
              </span>
            </div>

            <div className="p-3 rounded-md bg-ink-1 border border-line flex items-center justify-between">
              <span className="text-fg-2">Forecast Demand (LPS):</span>
              <span className="font-medium text-fg">
                {currentResults?.forecast?.forecast_24h[currentTimestep]?.forecast_demand_lps ?? 66.7} L/s
              </span>
            </div>

            <div className="p-3 rounded-md bg-ink-1 border border-line flex items-center justify-between">
              <span className="text-fg-2">Tank 2 Reserve Level:</span>
              <span className="font-medium text-fg">
                {currentResults?.tank_levels?.['2']?.[currentTimestep]?.toFixed(1) ?? '36.6'} m
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

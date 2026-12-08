import React, { useEffect, useState, useMemo } from 'react';
import type {
  NetworkTopology,
  NetworkNode,
  NetworkLink,
  SimulationResults,
  AIAlert,
  MLPrediction,
  NetworkEventLog,
} from './types';
import {
  fetchNetworkTopology,
  runBaselineSimulation,
  injectLeak,
  detectLeak,
  fetchEventLogs,
  recordEventLog,
} from './api';
import { HydraulicTwinView } from './views/HydraulicTwinView';
import { DemandForecastingView } from './views/DemandForecastingView';
import { GenAIAssistantView } from './views/GenAIAssistantView';
import { EngineeringFormulationsView } from './views/EngineeringFormulationsView';
import { ScenarioControlBar } from './components/ScenarioControlBar';
import { EventLogDrawer } from './components/EventLogDrawer';
import {
  Droplet,
  RefreshCw,
  Clock,
  Activity,
  TrendingUp,
  Bot,
  Sigma,
  ScrollText,
} from 'lucide-react';

export const App: React.FC = () => {
  const [topology, setTopology] = useState<NetworkTopology | null>(null);
  const [baselineResults, setBaselineResults] = useState<SimulationResults | null>(null);
  const [currentResults, setCurrentResults] = useState<SimulationResults | null>(null);
  const [liveMLPrediction, setLiveMLPrediction] = useState<MLPrediction | null>(null);

  const [selectedNode, setSelectedNode] = useState<NetworkNode | null>(null);
  const [selectedLink, setSelectedLink] = useState<NetworkLink | null>(null);
  const [leakNodeId, setLeakNodeId] = useState<string | null>(null);
  const [leakArea, setLeakArea] = useState<number>(0.005);
  const [currentTimestep, setCurrentTimestep] = useState<number>(12); // Hour 12:00 noon
  
  // Event Log Drawer State
  const [events, setEvents] = useState<NetworkEventLog[]>([]);
  const [isEventDrawerOpen, setIsEventDrawerOpen] = useState<boolean>(false);
  
  // Top-Level Navigation View: 'twin' | 'forecast' | 'genai' | 'formulations'
  const [currentView, setCurrentView] = useState<'twin' | 'forecast' | 'genai' | 'formulations'>(() => {
    const params = new URLSearchParams(window.location.search);
    const v = params.get('view');
    if (v === 'forecast' || v === 'genai' || v === 'formulations') return v;
    return 'twin';
  });

  // Scenario and Environmental States
  const [temperature, setTemperature] = useState<number>(22.0);
  const [isWeekend, setIsWeekend] = useState<number>(0);
  const [activePreset, setActivePreset] = useState<string | null>('nominal');

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Initial load: Fetch topology and run baseline simulation
  useEffect(() => {
    async function initData() {
      try {
        setIsLoading(true);
        setError(null);
        const net = await fetchNetworkTopology();
        setTopology(net);

        // Select junction 11 by default
        const defaultNode = net.nodes.find((n) => n.id === '11') || net.nodes[0];
        setSelectedNode(defaultNode);

        const sim = await runBaselineSimulation(22.0, 0);
        setBaselineResults(sim);
        setCurrentResults(sim);
        if (sim.ai_detection) {
          setLiveMLPrediction(sim.ai_detection);
        }

        // Fetch initial persistent event logs
        const initialLogs = await fetchEventLogs(50);
        setEvents(initialLogs);
      } catch (err: any) {
        setError(err.message || 'Failed to connect to backend.');
      } finally {
        setIsLoading(false);
      }
    }
    initData();
  }, []);

  // Update ML inference dynamically when currentTimestep or currentResults change
  useEffect(() => {
    // With no active leak, keep the prediction that came back with the baseline simulation
    if (!leakNodeId || !currentResults || !baselineResults) return;

    const junctions = ['10', '11', '12', '13', '21', '22', '23', '31', '32'];
    const currentP: Record<string, number> = {};
    const baselineP: Record<string, number> = {};

    junctions.forEach((j) => {
      currentP[j] = currentResults.pressures[j]?.[currentTimestep] ?? 80.0;
      baselineP[j] = baselineResults.pressures[j]?.[currentTimestep] ?? 80.0;
    });

    // Ignore responses that arrive after the inputs have changed again
    let cancelled = false;
    detectLeak(currentP, baselineP)
      .then((pred) => {
        if (!cancelled) setLiveMLPrediction(pred);
      })
      .catch((e) => console.warn('Real-time ML inference warning:', e));
    return () => {
      cancelled = true;
    };
  }, [leakNodeId, currentTimestep, currentResults, baselineResults]);

  // Format AI Alert from Scikit-learn Prediction
  const aiAlert = useMemo<AIAlert>(() => {
    if (!liveMLPrediction || !liveMLPrediction.is_leak) {
      return {
        isLeakDetected: false,
        probability: liveMLPrediction ? liveMLPrediction.leak_probability : 0.02,
        severity: 'NORMAL',
        detectedNode: null,
        timestamp: `${currentTimestep.toString().padStart(2, '0')}:00:00`,
        pressureDrop: 0,
        message: 'Hydraulic equilibrium nominal. All sensor pressures within normal operational baseline.',
        modelType: liveMLPrediction?.model_type,
        modelAccuracy: liveMLPrediction?.model_accuracy,
        topSensors: [],
      };
    }

    const drop = liveMLPrediction.max_pressure_drop;
    const node = liveMLPrediction.localized_node;

    return {
      isLeakDetected: true,
      probability: liveMLPrediction.leak_probability,
      severity: liveMLPrediction.severity,
      detectedNode: node,
      timestamp: `${currentTimestep.toString().padStart(2, '0')}:00:00`,
      pressureDrop: drop,
      message: `Scikit-learn Random Forest detected an active pipe breach localized at Junction ${node}. Max observed pressure drop is ${drop.toFixed(
        1
      )} m with ${((liveMLPrediction.confidence || 0.9) * 100).toFixed(0)}% model certainty.`,
      modelType: liveMLPrediction.model_type,
      modelAccuracy: liveMLPrediction.model_accuracy,
      topSensors: liveMLPrediction.top_affected_nodes,
    };
  }, [liveMLPrediction, currentTimestep]);

  // Handler: Change Scenario / Weather Conditions
  const handleScenarioChange = async (newTemp: number, newWeekend: number, presetId?: string) => {
    try {
      setIsLoading(true);
      setError(null);
      setTemperature(newTemp);
      setIsWeekend(newWeekend);
      if (presetId) setActivePreset(presetId);

      // Run baseline under new weather condition
      const baselineSim = await runBaselineSimulation(newTemp, newWeekend);
      setBaselineResults(baselineSim);

      if (leakNodeId) {
        // If leak active, re-simulate leak under new weather condition
        const leakSim = await injectLeak(leakNodeId, leakArea, newTemp, newWeekend);
        setCurrentResults(leakSim);
        if (leakSim.ai_detection) setLiveMLPrediction(leakSim.ai_detection);
      } else {
        setCurrentResults(baselineSim);
        if (baselineSim.ai_detection) setLiveMLPrediction(baselineSim.ai_detection);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to update scenario.');
    } finally {
      setIsLoading(false);
    }
  };

  // Handler: Inject Leak
  const handleInjectLeak = async (nodeId: string, leakArea: number) => {
    try {
      setIsLoading(true);
      setError(null);

      const node = topology?.nodes.find((n) => n.id === nodeId);
      if (node) setSelectedNode(node);

      const sim = await injectLeak(nodeId, leakArea, temperature, isWeekend);
      // Only mark the leak active once the backend has simulated it
      setLeakNodeId(nodeId);
      setLeakArea(leakArea);
      setCurrentResults(sim);
      if (sim.ai_detection) {
        setLiveMLPrediction(sim.ai_detection);
      }

      // Refresh event logs (backend auto-logs injectLeak with exact timestamp)
      fetchEventLogs(50).then((logs) => setEvents(logs)).catch(() => {});
    } catch (err: any) {
      setError(err.message || 'Failed to run leak simulation.');
    } finally {
      setIsLoading(false);
    }
  };

  // Handler: Reset Simulation
  const handleReset = async () => {
    try {
      setIsLoading(true);
      setError(null);
      setLeakNodeId(null);
      const sim = await runBaselineSimulation(temperature, isWeekend);
      setBaselineResults(sim);
      setCurrentResults(sim);
      if (sim.ai_detection) {
        setLiveMLPrediction(sim.ai_detection);
      }

      // Record equilibrium restored event
      await recordEventLog({
        event_type: 'EQUILIBRIUM_RESTORED',
        severity: 'NORMAL',
        node_id: null,
        details: 'Operator cleared active pipe breach. Hydraulic equilibrium and nominal baseline pressures restored.',
        simulation_hour: currentTimestep,
      });
      fetchEventLogs(50).then((logs) => setEvents(logs)).catch(() => {});
    } catch (err: any) {
      setError(err.message || 'Failed to reset.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-ink-1 text-fg flex flex-col font-sans selection:bg-accent/30 selection:text-fg">
      {/* Top Main Navigation Header Bar */}
      <header className="sticky top-0 z-50 bg-ink-0 border-b border-line px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 flex items-center justify-center">
            <Droplet className="w-5 h-5 text-accent" strokeWidth={1.75} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-medium text-fg m-0">
                HydroTwin AI
              </h1>
            </div>
          </div>
        </div>

        {/* Top-Level Navigation Modules */}
        <nav className="flex items-center gap-1 bg-ink-1 p-1 rounded-lg border border-line">
          <button
            onClick={() => setCurrentView('twin')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              currentView === 'twin'
                ? 'bg-ink-3 text-fg border border-line-2'
                : 'text-fg-2 hover:text-fg border border-transparent'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>Hydraulic Twin & Leak Detection</span>
          </button>

          <button
            onClick={() => setCurrentView('forecast')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              currentView === 'forecast'
                ? 'bg-ink-3 text-fg border border-line-2'
                : 'text-fg-2 hover:text-fg border border-transparent'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            <span>Urban Demand Forecasting (Chennai)</span>
          </button>

          <button
            onClick={() => setCurrentView('genai')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              currentView === 'genai'
                ? 'bg-ink-3 text-fg border border-line-2'
                : 'text-fg-2 hover:text-fg border border-transparent'
            }`}
          >
            <Bot className="w-4 h-4" />
            <span>GenAI Operator Assistant</span>
          </button>
        </nav>

        {/* Global Controls & Status */}
        <div className="flex items-center gap-3">
          {/* 24-Hour Timeline Scrubber */}
          <div className="flex items-center gap-2 bg-ink-1 border border-line px-3 py-1.5 rounded-md">
            <Clock className="w-4 h-4 text-fg-3" />
            <span className="text-xs text-fg-2 font-medium">Timeline:</span>
            <input
              type="range"
              min="0"
              max="24"
              value={currentTimestep}
              onChange={(e) => setCurrentTimestep(parseInt(e.target.value))}
              className="w-24 accent-accent bg-ink-3 rounded-lg h-1.5 cursor-pointer"
            />
            <span className="text-xs font-mono font-medium text-fg w-11">
              {currentTimestep.toString().padStart(2, '0')}:00
            </span>
          </div>

          {/* Reset button */}
          <button
            onClick={handleReset}
            disabled={isLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-ink-1 hover:bg-ink-3 border border-line text-fg-2 hover:text-fg text-xs font-medium transition-colors active:scale-[0.98] cursor-pointer"
            title="Reset to baseline"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>

          {/* Timestamped Event Log Drawer Toggle */}
          <button
            onClick={() => setIsEventDrawerOpen(true)}
            className={`relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors active:scale-[0.98] cursor-pointer ${
              leakNodeId
                ? 'bg-breach/10 border-breach/40 text-breach hover:bg-breach/20'
                : 'bg-ink-1 hover:bg-ink-3 border-line text-fg-2 hover:text-fg'
            }`}
            title="View Network Event Log with Timestamps"
          >
            <ScrollText className="w-3.5 h-3.5" />
            <span>Events</span>
            {events.length > 0 && (
              <span
                className={`px-1.5 rounded text-[11px] font-mono ${
                  leakNodeId
                    ? 'bg-breach/20 text-breach'
                    : 'text-fg-3'
                }`}
              >
                {events.length}
              </span>
            )}
          </button>

          {/* Small Top-Right Formulations & Physics Info Button */}
          <button
            onClick={() => setCurrentView((prev) => (prev === 'formulations' ? 'twin' : 'formulations'))}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors active:scale-[0.98] cursor-pointer ${
              currentView === 'formulations'
                ? 'bg-ink-3 text-fg border-line-2'
                : 'bg-ink-1 hover:bg-ink-3 border-line text-fg-2 hover:text-fg'
            }`}
            title="View Engineering & Mathematical Formulations"
          >
            <Sigma className="w-3.5 h-3.5" />
            <span>Formulas</span>
          </button>
        </div>
      </header>

      {/* Scenario Control Toolbar (Shown strictly on Demand Forecasting view) */}
      {currentView === 'forecast' && (
        <ScenarioControlBar
          temperature={temperature}
          isWeekend={isWeekend}
          onScenarioChange={handleScenarioChange}
          activePreset={activePreset}
          riskAssessment={currentResults?.risk_assessment}
          isLoading={isLoading}
        />
      )}

      {/* Main Viewport Container */}
      <main className="flex-1 p-6 max-w-[1600px] w-full mx-auto">
        {/* Error Banner */}
        {error && (
          <div className="mb-6 p-4 rounded-md bg-breach/10 border border-breach/40 text-breach text-sm flex items-center justify-between">
            <span>{error}</span>
            <button
              onClick={() => setError(null)}
              className="text-xs underline hover:text-fg cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Tab 1: Hydraulic Twin & Leak Detection View */}
        {currentView === 'twin' && (
          <HydraulicTwinView
            topology={topology}
            baselineResults={baselineResults}
            currentResults={currentResults}
            selectedNode={selectedNode}
            onSelectNode={setSelectedNode}
            selectedLink={selectedLink}
            onSelectLink={setSelectedLink}
            leakNodeId={leakNodeId}
            currentTimestep={currentTimestep}
            temperature={temperature}
            isWeekend={isWeekend}
            aiAlert={aiAlert}
            onInjectLeak={handleInjectLeak}
            onReset={handleReset}
            isLoading={isLoading}
            onNavigateToGenAI={() => setCurrentView('genai')}
          />
        )}

        {/* Tab 2: Urban Demand Forecasting View */}
        {currentView === 'forecast' && (
          <DemandForecastingView
            currentTimestep={currentTimestep}
            temperature={temperature}
            isWeekend={isWeekend}
            riskAssessment={currentResults?.risk_assessment}
          />
        )}

        {/* Tab 3: GenAI Decision Support Assistant View */}
        {currentView === 'genai' && (
          <GenAIAssistantView
            currentResults={currentResults}
            aiAlert={aiAlert}
            leakNodeId={leakNodeId}
            currentTimestep={currentTimestep}
            temperature={temperature}
            isWeekend={isWeekend}
          />
        )}

        {/* Tab 4: Engineering & Mathematical Formulations View */}
        {currentView === 'formulations' && (
          <EngineeringFormulationsView onBack={() => setCurrentView('twin')} />
        )}
      </main>

      {/* Slide-over Chronological Event Audit Log Drawer */}
      <EventLogDrawer
        isOpen={isEventDrawerOpen}
        onClose={() => setIsEventDrawerOpen(false)}
        events={events}
        onRefresh={async () => {
          const refreshed = await fetchEventLogs(50);
          setEvents(refreshed);
        }}
        onClearEvents={() => setEvents([])}
        activeLeakNodeId={leakNodeId}
      />
    </div>
  );
};

export default App;

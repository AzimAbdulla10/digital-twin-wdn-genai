import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  ReferenceLine,
} from 'recharts';
import type { NetworkNode, SimulationResults } from '../types';
import { Gauge, TrendingDown } from 'lucide-react';

interface PressureChartProps {
  selectedNode: NetworkNode | null;
  baselineResults: SimulationResults | null;
  currentResults: SimulationResults | null;
  leakNodeId: string | null;
  currentTimestep: number;
}

export const PressureChart: React.FC<PressureChartProps> = ({
  selectedNode,
  baselineResults,
  currentResults,
  leakNodeId,
  currentTimestep,
}) => {
  if (!selectedNode) {
    return (
      <div className="w-full h-72 bg-ink-2 rounded-xl border border-line p-6 flex flex-col items-center justify-center text-fg-3">
        <Gauge className="w-10 h-10 mb-2 opacity-40 text-accent" />
        <p className="text-sm">Select a junction or node on the map to inspect pressure history</p>
      </div>
    );
  }

  const times = baselineResults?.times || currentResults?.times || Array.from({ length: 25 }, (_, i) => i);
  const baselinePressures = baselineResults?.pressures[selectedNode.id] || [];
  const currentPressures = currentResults?.pressures[selectedNode.id] || [];

  const chartData = times.map((t, idx) => ({
    hour: `${t}:00`,
    time: t,
    baseline: baselinePressures[idx] !== undefined ? Number(baselinePressures[idx].toFixed(2)) : null,
    simulated: currentPressures[idx] !== undefined ? Number(currentPressures[idx].toFixed(2)) : null,
  }));

  const activeBaseline = baselinePressures[currentTimestep] || 0;
  const activeCurrent = currentPressures[currentTimestep] || 0;
  const deltaPressure = activeCurrent - activeBaseline;
  const isDrop = deltaPressure < -1;

  const isTank = selectedNode.type === 'tank';

  return (
    <div className="w-full bg-ink-2 rounded-xl border border-line p-5 flex flex-col ">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-md border bg-ink-3 text-fg-2 border-line">
            <Gauge className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-medium text-fg flex items-center gap-2">
              {isTank ? 'Storage Level:' : 'Pressure Profile:'}{' '}
              <span className="text-fg-2 font-mono">
                {isTank ? `Tank ${selectedNode.id}` : `Node ${selectedNode.id}`}
              </span>
              {leakNodeId === selectedNode.id && (
                <span className="text-xs px-2 py-0.5 rounded-md bg-breach/10 text-breach border border-breach/30">
                  Leak Injected
                </span>
              )}
            </h3>
            <p className="text-xs text-fg-2">
              {isTank 
                ? '24-Hour Tank Storage Level (m) & Buffer Reserve Trajectory'
                : '24-Hour Pressure Head (m) Hydraulic Response'}
            </p>
          </div>
        </div>

        {/* Current Delta Badge */}
        {currentResults && (
          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className="text-xs text-fg-2">At Hour {currentTimestep}:00</span>
              <div className="text-xl font-mono font-medium text-fg">
                {activeCurrent.toFixed(1)} m {isTank ? `(${((activeCurrent / 45.72) * 100).toFixed(0)}%)` : ''}
              </div>
            </div>
            {isDrop && !isTank && (
              <div className="flex items-center gap-1 px-2 py-1 rounded-md bg-breach/10 border border-breach/30 text-breach text-xs font-mono font-medium">
                <TrendingDown className="w-3.5 h-3.5" />
                {deltaPressure.toFixed(1)} m
              </div>
            )}
          </div>
        )}
      </div>

      {/* Chart */}
      <div className="w-full h-56">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="pressureFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={leakNodeId ? '#e5484d' : '#4aa3ff'} stopOpacity={0.18} />
                <stop offset="100%" stopColor={leakNodeId ? '#e5484d' : '#4aa3ff'} stopOpacity={0} />
              </linearGradient>
            </defs>

            <CartesianGrid stroke="rgba(237, 237, 237, 0.06)" vertical={false} />
            <XAxis dataKey="hour" axisLine={false} tickLine={false} tick={{ fill: '#85858b', fontSize: 11, fontFamily: 'Geist Mono, monospace' }} />
            <YAxis axisLine={false} tickLine={false} tick={{ fill: '#85858b', fontSize: 11, fontFamily: 'Geist Mono, monospace' }} domain={['auto', 'auto']} unit="m" />
            <Tooltip
              contentStyle={{
                backgroundColor: '#19191b',
                borderColor: 'rgba(237, 237, 237, 0.14)',
                borderRadius: '8px',
                fontSize: '12px',
                color: '#ededed',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px', color: '#a1a1a6' }} />

            <ReferenceLine
              x={`${currentTimestep}:00`}
              stroke="rgba(237, 237, 237, 0.2)"
              label={{ value: 'Current', fill: '#85858b', fontSize: 11, position: 'insideTopLeft' }}
            />

            {/* Baseline Area */}
            <Area
              type="monotone"
              dataKey="baseline"
              name="Baseline Normal"
              stroke="#85858b"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              fillOpacity={1}
              fill="transparent"
            />

            {/* Simulated / Leak Area */}
            {currentResults && (
              <Area
                type="monotone"
                dataKey="simulated"
                name={leakNodeId ? "With Leak" : "Live Simulation"}
                stroke={leakNodeId ? "#e5484d" : "#4aa3ff"}
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#pressureFill)"
              />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

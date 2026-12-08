import React from 'react';
import {
  Sun,
  CloudRain,
  Calendar,
  Thermometer,
  Activity,
  Zap,
} from 'lucide-react';
import type { RiskAssessment } from '../types';

export interface ScenarioPreset {
  id: string;
  label: string;
  temp: number;
  isWeekend: number;
  icon: React.ReactNode;
  desc: string;
}

interface ScenarioControlBarProps {
  temperature: number;
  isWeekend: number;
  onScenarioChange: (temp: number, weekend: number, presetId?: string) => void;
  activePreset: string | null;
  riskAssessment?: RiskAssessment;
  isLoading: boolean;
}

const PRESETS: ScenarioPreset[] = [
  {
    id: 'nominal',
    label: 'Nominal Baseline (28°C)',
    temp: 28.0,
    isWeekend: 0,
    icon: <Activity className="w-3.5 h-3.5" />,
    desc: 'Standard weekday diurnal demand in Chennai',
  },
  {
    id: 'heatwave',
    label: 'Summer Heatwave (38°C)',
    temp: 38.0,
    isWeekend: 0,
    icon: <Sun className="w-3.5 h-3.5" />,
    desc: '+16% thermal surge & high tank draw-down',
  },
  {
    id: 'cool_rain',
    label: 'Monsoon Rainy Day (23°C)',
    temp: 23.0,
    isWeekend: 0,
    icon: <CloudRain className="w-3.5 h-3.5" />,
    desc: 'Reduced municipal consumption during rainfall',
  },
  {
    id: 'weekend',
    label: 'Weekend Peak (30°C)',
    temp: 30.0,
    isWeekend: 1,
    icon: <Calendar className="w-3.5 h-3.5" />,
    desc: 'Shifted morning residential peak',
  },
];

export const ScenarioControlBar: React.FC<ScenarioControlBarProps> = ({
  temperature,
  isWeekend,
  onScenarioChange,
  activePreset,
  riskAssessment,
  isLoading,
}) => {
  return (
    <div className="bg-ink-0 border-b border-line px-6 py-2 flex flex-wrap items-center justify-between gap-4">
      {/* Left: Section Title & Presets */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2 pr-3 border-r border-line">
          <div className="p-1.5 rounded-md bg-ink-3 text-fg-2 border border-line">
            <Zap className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-medium text-fg">
            Predictive Scenario:
          </span>
        </div>

        {/* Preset Buttons */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {PRESETS.map((p) => {
            const isSelected = activePreset === p.id;
            return (
              <button
                key={p.id}
                onClick={() => onScenarioChange(p.temp, p.isWeekend, p.id)}
                disabled={isLoading}
                title={p.desc}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-ink-3 text-fg border border-line-2'
                    : 'bg-ink-1 hover:bg-ink-3 text-fg-2 hover:text-fg border border-line'
                }`}
              >
                {p.icon}
                <span>{p.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Custom Environmental Controls & Quick Risk KPI */}
      <div className="flex items-center gap-4 flex-wrap">
        {/* Sliders Box */}
        <div className="flex items-center gap-3 bg-ink-1 px-3 py-1 rounded-md border border-line text-xs">
          {/* Temperature Slider */}
          <div className="flex items-center gap-1.5">
            <Thermometer className="w-3.5 h-3.5 text-fg-3" />
            <span className="text-fg-2">Temp:</span>
            <input
              type="range"
              min="10"
              max="42"
              step="1"
              value={temperature}
              onChange={(e) => onScenarioChange(parseFloat(e.target.value), isWeekend, 'custom')}
              className="w-20 accent-accent bg-ink-3 rounded-lg h-1.5 cursor-pointer"
            />
            <span className="font-mono font-medium text-fg w-9">{temperature}°C</span>
          </div>

          <span className="w-px h-4 bg-line-2" />

          {/* Weekend Toggle */}
          <button
            onClick={() => onScenarioChange(temperature, isWeekend === 1 ? 0 : 1, 'custom')}
            className={`px-2 py-0.5 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
              isWeekend === 1
                ? 'bg-ink-4 border-line-2 text-fg'
                : 'bg-ink-3 border-line text-fg-2 hover:text-fg'
            }`}
          >
            {isWeekend === 1 ? 'Weekend' : 'Weekday'}
          </button>
        </div>

        {/* 24h Risk Badge */}
        {riskAssessment && (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[11px] px-2 py-1 rounded-md bg-ink-1 border border-line text-fg-2 font-mono flex items-center gap-1.5">
              <span className="text-fg-3">Min P:</span>
              <span
                className={
                  riskAssessment.min_pressure.status === 'ELEVATED_STRESS'
                    ? 'text-surge font-medium'
                    : 'text-fg font-medium'
                }
              >
                J{riskAssessment.min_pressure.node} ({riskAssessment.min_pressure.pressure_m}m @ {riskAssessment.min_pressure.hour})
              </span>
            </span>

            <span className="text-[11px] px-2 py-1 rounded-md bg-ink-1 border border-line text-fg-2 font-mono flex items-center gap-1.5">
              <span className="text-fg-3">Tank 2:</span>
              <span
                className={
                  riskAssessment.tank_reserve.status === 'DEPLETION_RISK'
                    ? 'text-breach font-medium'
                    : 'text-fg-2 font-medium'
                }
              >
                {riskAssessment.tank_reserve.capacity_pct}% reserve
              </span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

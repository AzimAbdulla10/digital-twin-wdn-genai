import React from 'react';
import type { AIAlert, DisambiguationInfo, RiskAssessment } from '../types';

import {
  ShieldCheck,
  AlertTriangle,
  Cpu,
  ArrowUpRight,
  Zap,
  Target,
  ThermometerSun,
  Activity,
  Droplet,
} from 'lucide-react';

interface AIAlertCardProps {
  alert: AIAlert | null;
  disambiguation?: DisambiguationInfo;
  riskAssessment?: RiskAssessment;
  onAskGPT?: () => void;
}

export const AIAlertCard: React.FC<AIAlertCardProps> = ({
  alert,
  disambiguation,
  riskAssessment,
  onAskGPT,
}) => {
  const isLeak = alert?.isLeakDetected || disambiguation?.status === 'ANOMALOUS_LEAK_CONFIRMED';
  const isDemandSurge = disambiguation?.status === 'WEATHER_DEMAND_SURGE';

  return (
    <div
      className={`w-full rounded-xl border p-5 flex flex-col transition-colors duration-300 ${
        isLeak
          ? 'bg-ink-2 border-breach/40'
          : isDemandSurge
          ? 'bg-ink-2 border-surge/30'
          : 'bg-ink-2 border-line'
      }`}
    >
      {/* Header with Model Badge */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div
            className="p-1.5 rounded-md border bg-ink-3 text-fg-2 border-line"
          >
            <Cpu className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-medium text-fg">AI Diagnostic & Disambiguation</h3>
            <p className="text-[11px] text-fg-2">
              {alert?.modelType || 'Random Forest + HistGradientBoosting'} • Dual-Model Pipeline
            </p>
          </div>
        </div>

        <span
          className={`text-xs px-2 py-0.5 rounded-md font-medium font-mono border ${
            isLeak
              ? 'bg-breach/10 text-breach border-breach/30'
              : isDemandSurge
              ? 'bg-surge/10 text-surge border-surge/30'
              : 'bg-ok/10 text-ok border-ok/30'
          }`}
        >
          {isLeak ? 'PIPE BREACH' : isDemandSurge ? 'DEMAND SURGE' : 'NOMINAL'}
        </span>
      </div>

      {/* Main Metric Banner */}
      <div className="flex items-center justify-between p-4 rounded-lg bg-ink-1 border border-line mb-3">
        <div className="flex items-center gap-3">
          {isLeak ? (
            <div className="p-2 rounded-md bg-breach/10 text-breach border border-breach/20">
              <AlertTriangle className="w-6 h-6" />
            </div>
          ) : isDemandSurge ? (
            <div className="p-2 rounded-md bg-surge/10 text-surge border border-surge/20">
              <ThermometerSun className="w-6 h-6" />
            </div>
          ) : (
            <div className="p-2 rounded-md bg-ink-3 text-fg-2 border border-line">
              <ShieldCheck className="w-6 h-6" />
            </div>
          )}

          <div>
            <div className="text-xs text-fg-2">
              {isLeak ? 'Leak Certainty' : isDemandSurge ? 'Forecast Confidence' : 'System Stability'}
            </div>
            <div
              className={`text-[28px] leading-8 font-medium font-mono ${
                isLeak ? 'text-breach' : isDemandSurge ? 'text-surge' : 'text-fg'
              }`}
            >
              {isLeak
                ? `${((alert?.probability || 0.96) * 100).toFixed(1)}%`
                : isDemandSurge
                ? `${((disambiguation?.confidence || 0.94) * 100).toFixed(0)}%`
                : '100%'}
            </div>
          </div>
        </div>

        <div className="text-right">
          <div className="text-xs text-fg-2 flex items-center justify-end gap-1">
            <Target className="w-3 h-3 text-fg-3" /> Disambiguation
          </div>
          <div className="text-xs font-mono font-medium text-fg mt-0.5">
            {isLeak ? (
              <span className="text-breach">Leak Confirmed (J{alert?.detectedNode || disambiguation?.localized_node})</span>
            ) : isDemandSurge ? (
              <span className="text-surge">Normal Thermal Surge</span>
            ) : (
              <span className="text-fg">Baseline Nominal</span>
            )}
          </div>
        </div>
      </div>

      {/* AI Disambiguation Explanatory Callout */}
      {disambiguation && (
        <div className="p-3 rounded-lg bg-ink-1 border border-line text-xs mb-3">
          <div className="flex items-center gap-1.5 font-medium text-fg mb-1">
            <Activity className="w-3.5 h-3.5 text-fg-3" />
            <span>{disambiguation.title}</span>
          </div>
          <p className="text-[11px] text-fg-2 leading-relaxed">
            {disambiguation.reason}
          </p>
          <div className="mt-2 pt-2 border-t border-line flex items-center gap-1.5 text-[11px] text-fg-2 font-mono">
            <Droplet className="w-3 h-3 text-fg-3" />
            <span>Action: {disambiguation.action_required}</span>
          </div>
        </div>
      )}

      {/* 24-Hour Lookahead Risk Summary */}
      {riskAssessment && (
        <div className="grid grid-cols-2 gap-2 mb-3 text-xs">
          <div className="bg-ink-1 p-3 rounded-md border border-line">
            <span className="text-fg-2 text-[11px] block">24h Predicted Min Head</span>
            <span
              className={`font-mono font-medium text-xs ${
                riskAssessment.min_pressure.status === 'ELEVATED_STRESS'
                  ? 'text-surge'
                  : 'text-fg'
              }`}
            >
              J{riskAssessment.min_pressure.node}: {riskAssessment.min_pressure.pressure_m} m ({riskAssessment.min_pressure.hour})
            </span>
          </div>

          <div className="bg-ink-1 p-3 rounded-md border border-line">
            <span className="text-fg-2 text-[11px] block">Tank 2 Reserve Forecast</span>
            <span
              className={`font-mono font-medium text-xs ${
                riskAssessment.tank_reserve.status === 'DEPLETION_RISK'
                  ? 'text-breach'
                  : 'text-fg'
              }`}
            >
              {riskAssessment.tank_reserve.capacity_pct}% ({riskAssessment.tank_reserve.min_level_m}m)
            </span>
          </div>
        </div>
      )}

      {/* Top Affected Sensors Breakdown */}
      {isLeak && alert?.topSensors && alert.topSensors.length > 0 && (
        <div className="mb-3 p-3 rounded-lg bg-ink-1 border border-line text-xs">
          <span className="text-fg-2 block mb-1.5 font-medium text-[11px]">
            Sensor Anomaly Signatures:
          </span>
          <div className="grid grid-cols-3 gap-1.5 font-mono text-[11px]">
            {alert.topSensors.map((s) => (
              <div
                key={s.node}
                className="bg-ink-2 px-2 py-1 rounded border border-line flex items-center justify-between"
              >
                <span className="text-fg-2">J{s.node}</span>
                <span className="text-breach font-medium">-{s.drop.toFixed(1)}m</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* GenAI CTA Trigger */}
      {isLeak && onAskGPT && (
        <button
          onClick={onAskGPT}
          className="w-full flex items-center justify-between px-3 py-2 rounded-md bg-accent hover:bg-accent/90 text-ink-0 text-xs font-medium transition-colors group cursor-pointer"
        >
          <span className="flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5" />
            <span>Generate Gemini Incident Triage</span>
          </span>
          <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
        </button>
      )}


    </div>
  );
};

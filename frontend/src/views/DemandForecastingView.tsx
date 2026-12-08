import React, { useEffect, useState } from 'react';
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
import type { DemandForecastResponse, RiskAssessment } from '../types';
import { fetchDemandForecast } from '../api';
import { AIOverviewCard } from '../components/AIOverviewCard';
import {
  TrendingUp,
  Loader2,
  Layers,
  Zap,
} from 'lucide-react';

interface DemandForecastingViewProps {
  currentTimestep: number;
  temperature: number;
  isWeekend: number;
  riskAssessment?: RiskAssessment;
}

export const DemandForecastingView: React.FC<DemandForecastingViewProps> = ({
  currentTimestep,
  temperature,
  isWeekend,
  riskAssessment,
}) => {
  const [forecastData, setForecastData] = useState<DemandForecastResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadForecast() {
      try {
        setIsLoading(true);
        setError(null);
        const data = await fetchDemandForecast(temperature, isWeekend);
        setForecastData(data);
      } catch (err: any) {
        setError(err.message || 'Failed to load demand forecast.');
      } finally {
        setIsLoading(false);
      }
    }
    loadForecast();
  }, [temperature, isWeekend]);

  const chartData =
    forecastData?.forecast_24h.map((pt) => ({
      hour: pt.hour,
      demand: pt.forecast_demand_lps,
      upper: pt.upper_bound_lps,
      lower: pt.lower_bound_lps,
      temp: pt.temperature_c,
    })) || [];

  // The timeline runs 0-24 but the daily forecast has hours 0-23; 24:00 is the next day's 00:00
  const forecastHour = currentTimestep % 24;
  const currentPt = forecastData?.forecast_24h[forecastHour];

  return (
    <div className="flex flex-col gap-6">
      {/* KPI Stats Grid (4 Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Peak Demand Card */}
        <div className="bg-ink-2 p-5 rounded-xl border border-line flex items-center justify-between">
          <div>
            <span className="text-xs text-fg-2 block mb-1">Peak Consumption</span>
            <div className="text-[28px] leading-8 font-medium font-mono text-fg">
              {forecastData?.peak_demand.value_lps ?? '--'} L/s
            </div>
            <span className="text-xs text-fg-3 mt-2 block">
              Peak Hour: {forecastData?.peak_demand.hour ?? '--'}
            </span>
          </div>
        </div>

        {/* Min Night Flow Card */}
        <div className="bg-ink-2 p-5 rounded-xl border border-line flex items-center justify-between">
          <div>
            <span className="text-xs text-fg-2 block mb-1">Min Night Flow (MNF)</span>
            <div className="text-[28px] leading-8 font-medium font-mono text-fg">
              {forecastData?.minimum_demand.value_lps ?? '--'} L/s
            </div>
            <span className="text-xs text-fg-3 mt-2 block">
              Base Leakage Nominal
            </span>
          </div>
        </div>

        {/* Model Accuracy Card */}
        <div className="bg-ink-2 p-5 rounded-xl border border-line flex items-center justify-between">
          <div>
            <span className="text-xs text-fg-2 block mb-1">Model Accuracy (Test Set)</span>
            <div className="text-[28px] leading-8 font-medium font-mono text-fg">
              {forecastData ? `${(forecastData.model_r2_score * 100).toFixed(1)}% R²` : '--'}
            </div>
            <span className="text-xs text-fg-3 mt-2 block font-mono">
              MAE: {forecastData?.model_mae_lps ?? '--'} L/s
            </span>
          </div>
        </div>

        {/* Dataset Provenance Card */}
        <div className="bg-ink-2 p-5 rounded-xl border border-line flex items-center justify-between">
          <div>
            <span className="text-xs text-fg-2 block mb-1">Benchmark Dataset</span>
            <div className="text-[28px] leading-8 font-medium text-fg truncate">
              Chennai DMA Dataset
            </div>
            <span className="text-xs text-fg-3 mt-2 block font-mono">
              19,679 Continuous Hours
            </span>
          </div>
        </div>
      </div>

      {/* Main Grid: Forecast Curve (8 Cols) + Side AI Overview Card (4 Cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Forecast Curve Chart */}
        <div className="lg:col-span-8 bg-ink-2 rounded-xl border border-line p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="p-1.5 rounded-md bg-ink-3 text-fg-2 border border-line">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-medium text-fg flex items-center gap-2">
                  24-Hour Predictive Municipal Demand Curve
                  <span className="text-xs px-2.5 py-0.5 rounded text-fg-3 font-mono">
                    HistGradientBoostingRegressor
                  </span>
                  {isLoading && <Loader2 className="w-4 h-4 animate-spin text-fg-2" />}
                </h2>
                <p className="text-xs text-fg-2">
                  Weather-correlated time-series regression with 95% confidence intervals
                </p>
              </div>
            </div>

            {error && (
              <div className="p-3 mb-4 bg-breach/10 border border-breach/30 rounded-md text-breach text-xs">
                {error}
              </div>
            )}
          </div>

          {/* Recharts Area */}
          <div className="w-full h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 15, right: 15, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="forecastGradLarge" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4aa3ff" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="#4aa3ff" stopOpacity={0} />
                  </linearGradient>
                </defs>

                <CartesianGrid stroke="rgba(237, 237, 237, 0.06)" vertical={false} />
                <XAxis dataKey="hour" axisLine={false} tickLine={false} tick={{ fill: '#85858b', fontSize: 12, fontFamily: 'Geist Mono, monospace' }} />
                <YAxis
                  axisLine={false}
                  tick={{ fill: '#85858b', fontSize: 12, fontFamily: 'Geist Mono, monospace' }}
                  tickLine={false}
                  domain={['auto', 'auto']}
                  unit=" L/s"
                />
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
                  x={`${forecastHour.toString().padStart(2, '0')}:00`}
                  stroke="rgba(237, 237, 237, 0.24)"
                  label={{
                    value: `Timeline: ${currentTimestep}:00`,
                    fill: '#a1a1a6',
                    fontSize: 11,
                    position: 'insideTopLeft',
                  }}
                />

                {/* Upper Confidence Band */}
                <Area
                  type="monotone"
                  dataKey="upper"
                  name="95% Upper Confidence Bound"
                  stroke="#85858b"
                  strokeWidth={1}
                  strokeDasharray="4 4"
                  fillOpacity={0}
                />

                {/* Main Forecast Curve */}
                <Area
                  type="monotone"
                  dataKey="demand"
                  name="ML Predicted Demand"
                  stroke="#4aa3ff"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#forecastGradLarge)"
                />

                {/* Lower Confidence Band */}
                <Area
                  type="monotone"
                  dataKey="lower"
                  name="95% Lower Confidence Bound"
                  stroke="#85858b"
                  strokeWidth={1}
                  strokeDasharray="4 4"
                  fillOpacity={0}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Side AI Overview Card */}
        <div className="lg:col-span-4 flex flex-col">
          <AIOverviewCard
            viewContext="demand-forecasting"
            title="Daily Water Summary"
            currentTimestep={currentTimestep}
            temperature={temperature}
            isWeekend={isWeekend}
            riskAssessment={riskAssessment}
            forecastData={forecastData}
          />
        </div>
      </div>

      {/* Bottom 2-Column Analytical Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Distributed Junction Demand Grid (6 Cols) */}
        <div className="lg:col-span-6 bg-ink-2 rounded-xl border border-line p-5 flex flex-col ">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-md bg-ink-3 text-fg-2 border border-line">
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-medium text-fg">
                  Distributed Spatial Demands
                </h3>
                <p className="text-xs text-fg-2">
                  Hourly nodal allocation across 9 junction nodes at {currentTimestep}:00
                </p>
              </div>
            </div>

            <span className="text-xs font-mono text-fg-2">
              Total: {currentPt?.forecast_demand_lps ?? '--'} L/s
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {currentPt?.junction_demands &&
              Object.entries(currentPt.junction_demands).map(([nodeId, val]) => (
                <div
                  key={nodeId}
                  className="bg-ink-1 p-3 rounded-md border border-line flex items-center justify-between"
                >
                  <span className="text-fg-2 font-mono text-xs">Junction J{nodeId}</span>
                  <span className="font-mono font-medium text-fg text-sm">{val} L/s</span>
                </div>
              ))}
          </div>
        </div>

        {/* Right: 24h Hydraulic Impact & Storage Buffer Forecast (6 Cols) */}
        <div className="lg:col-span-6 bg-ink-2 rounded-xl border border-line p-5 flex flex-col justify-between ">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="p-1.5 rounded-md bg-ink-3 text-fg-2 border border-line">
                <Zap className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-medium text-fg">
                  24-Hour Forward Hydraulic Risk Assessment
                </h3>
                <p className="text-xs text-fg-2">
                  Predicted physical network stresses under forecasted consumption
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs mb-4">
              <div className="bg-ink-1 p-4 rounded-md border border-line">
                <span className="text-fg-2 block mb-1 text-[11px]">Lowest Predicted Head</span>
                <span className="text-base font-medium font-mono text-surge">
                  J{riskAssessment?.min_pressure.node ?? '31'}:{' '}
                  {riskAssessment?.min_pressure.pressure_m ?? '76.5'} m
                </span>
                <span className="text-[11px] text-fg-3 block mt-1">
                  Expected at {riskAssessment?.min_pressure.hour ?? '08:00'} (Morning Rush)
                </span>
              </div>

              <div className="bg-ink-1 p-4 rounded-md border border-line">
                <span className="text-fg-2 block mb-1 text-[11px]">Tank 2 Reserve Drawdown</span>
                <span className="text-base font-medium font-mono text-fg">
                  {riskAssessment?.tank_reserve.capacity_pct ?? '74.0'}% Minimum
                </span>
                <span className="text-[11px] text-fg-3 block mt-1">
                  Level {riskAssessment?.tank_reserve.min_level_m ?? '33.8'}m @{' '}
                  {riskAssessment?.tank_reserve.min_hour ?? '16:00'}
                </span>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-md bg-ink-1 border border-line text-xs text-fg-2 flex items-center justify-between font-mono">
            <span>Total Delivered 24h Volume:</span>
            <span className="text-fg font-medium">
              {riskAssessment?.total_delivered_m3 ?? 5780} m³
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

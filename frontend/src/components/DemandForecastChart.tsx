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
import type { DemandForecastResponse } from '../types';
import { fetchDemandForecast } from '../api';
import { TrendingUp, AlertCircle, BarChart3, Sun, Moon, Loader2, ThermometerSun } from 'lucide-react';

interface DemandForecastChartProps {
  currentTimestep: number;
  temperature?: number;
  isWeekend?: number;
}

export const DemandForecastChart: React.FC<DemandForecastChartProps> = ({
  currentTimestep,
  temperature = 22.0,
  isWeekend = 0,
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

  const chartData = forecastData?.forecast_24h.map((pt) => ({
    hour: pt.hour,
    demand: pt.forecast_demand_lps,
    upper: pt.upper_bound_lps,
    lower: pt.lower_bound_lps,
    temp: pt.temperature_c,
  })) || [];

  const currentPt = forecastData?.forecast_24h[currentTimestep];

  return (
    <div className="w-full bg-ink-2 rounded-xl border border-line p-5 flex flex-col ">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-md bg-ink-3 text-fg-2 border border-line">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-medium text-fg flex items-center gap-2">
              24-Hour Water Demand Forecast
              <span className="text-[11px] px-2 py-0.5 rounded text-fg-3 font-mono">
                Chennai DMA Benchmark (98.4% R²)
              </span>
              {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-fg-2" />}
            </h3>
            <p className="text-xs text-fg-2">
              HistGradientBoosting Model • 19,679 Historical Hourly Observations
            </p>
          </div>
        </div>

        {/* Synced Scenario Condition Badge */}
        <div className="flex items-center gap-2 bg-ink-1 px-3 py-1.5 rounded-md border border-line text-xs text-fg-2 font-mono">
          <ThermometerSun className="w-3.5 h-3.5 text-surge" />
          <span className="text-surge font-medium">{temperature}°C</span>
          <span className="text-fg-3">•</span>
          <span className={isWeekend ? 'text-fg-2' : 'text-fg-2'}>
            {isWeekend ? 'Weekend Pattern' : 'Weekday Pattern'}
          </span>
        </div>
      </div>

      {error && (
        <div className="p-2.5 mb-3 bg-breach/10 border border-breach/30 rounded-md text-breach text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-breach" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Stats Bar */}
      {forecastData && (
        <div className="grid grid-cols-3 gap-2.5 mb-3 text-xs">
          <div className="bg-ink-1/80 p-2.5 rounded-md border border-line flex items-center justify-between">
            <div>
              <span className="text-fg-2 text-[11px] block">Peak Consumption</span>
              <span className="font-mono font-medium text-surge text-sm">
                {forecastData.peak_demand.value_lps} L/s
              </span>
            </div>
            <Sun className="w-4 h-4 text-surge/60" />
          </div>

          <div className="bg-ink-1/80 p-2.5 rounded-md border border-line flex items-center justify-between">
            <div>
              <span className="text-fg-2 text-[11px] block">Min Night Flow (MNF)</span>
              <span className="font-mono font-medium text-accent text-sm">
                {forecastData.minimum_demand.value_lps} L/s
              </span>
            </div>
            <Moon className="w-4 h-4 text-accent/60" />
          </div>

          <div className="bg-ink-1/80 p-2.5 rounded-md border border-line flex items-center justify-between">
            <div>
              <span className="text-fg-2 text-[11px] block">At Hour {currentTimestep}:00</span>
              <span className="font-mono font-medium text-fg-2 text-sm">
                {currentPt ? `${currentPt.forecast_demand_lps} L/s` : '--'}
              </span>
            </div>
            <BarChart3 className="w-4 h-4 text-fg-2/60" />
          </div>
        </div>
      )}

      {/* Recharts Forecast Curve */}
      <div className="w-full h-52">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            

            <CartesianGrid strokeDasharray="3 3" stroke="#2c2c2f" vertical={false} />
            <XAxis dataKey="hour" stroke="#85858b" fontSize={11} tickLine={false} />
            <YAxis stroke="#85858b" fontSize={11} tickLine={false} domain={['auto', 'auto']} unit=" L/s" />
            <Tooltip
              contentStyle={{
                backgroundColor: '#09090b',
                borderColor: '#2c2c2f',
                borderRadius: '0.75rem',
                fontSize: '12px',
                color: '#ededed',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }} />

            <ReferenceLine
              x={`${currentTimestep.toString().padStart(2, '0')}:00`}
              stroke="#2c2c2f"
              strokeDasharray="3 3"
              label={{ value: 'Active', fill: '#85858b', fontSize: 10, position: 'insideTopLeft' }}
            />

            {/* Upper Confidence Band */}
            <Area
              type="monotone"
              dataKey="upper"
              name="95% Upper Bound"
              stroke="#85858b"
              strokeWidth={1}
              strokeDasharray="3 3"
              fillOpacity={0}
            />

            {/* Main Forecast Curve */}
            <Area
              type="monotone"
              dataKey="demand"
              name="ML Demand Forecast"
              stroke="#ffffff"
              strokeWidth={2.5}
              fillOpacity={1}
              fill="transparent"
            />

            {/* Lower Confidence Band */}
            <Area
              type="monotone"
              dataKey="lower"
              name="95% Lower Bound"
              stroke="#85858b"
              strokeWidth={1}
              strokeDasharray="3 3"
              fillOpacity={0}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Footer Advisory */}
      {forecastData && (
        <div className="flex items-center justify-between text-[11px] text-fg-2 pt-2.5 border-t border-line mt-1">
          <span className="flex items-center gap-1.5 text-surge">
            <AlertCircle className="w-3.5 h-3.5" /> Peak Hour Alert: {forecastData.peak_demand.hour} (
            {forecastData.peak_demand.value_lps} L/s)
          </span>
          <span className="text-fg-3 font-mono">
            MAE: {forecastData.model_mae_lps} L/s
          </span>
        </div>
      )}
    </div>
  );
};

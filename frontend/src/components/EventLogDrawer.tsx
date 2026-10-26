import React, { useState } from 'react';
import type { NetworkEventLog } from '../types';

interface EventLogDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  events: NetworkEventLog[];
  onRefresh?: () => void;
  onClearEvents?: () => void;
  activeLeakNodeId?: string | null;
}

export const EventLogDrawer: React.FC<EventLogDrawerProps> = ({
  isOpen,
  onClose,
  events,
  onRefresh,
  onClearEvents,
  activeLeakNodeId,
}) => {
  const [filterSeverity, setFilterSeverity] = useState<'ALL' | 'CRITICAL' | 'ELEVATED' | 'NORMAL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  if (!isOpen) return null;

  const filteredEvents = events.filter((ev) => {
    if (filterSeverity !== 'ALL') {
      if (filterSeverity === 'CRITICAL' && ev.severity !== 'CRITICAL' && ev.severity !== 'HIGH') {
        return false;
      }
      if (filterSeverity === 'ELEVATED' && ev.severity !== 'ELEVATED') {
        return false;
      }
      if (filterSeverity === 'NORMAL' && ev.severity !== 'NORMAL') {
        return false;
      }
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchNode = ev.node_id?.toLowerCase().includes(q);
      const matchType = ev.event_type.toLowerCase().includes(q);
      const matchDetails = ev.details.toLowerCase().includes(q);
      return matchNode || matchType || matchDetails;
    }
    return true;
  });

  const handleExportJSON = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(events, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `water_twin_event_log_${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const formatConfidence = (conf: number) => {
    // Normalizes both ratio (0.0 - 1.0) and percentage (0 - 100)
    const pct = conf <= 1.0 ? conf * 100 : conf;
    return `${Math.min(100, Math.max(0, pct)).toFixed(0)}%`;
  };

  const getSeverityBadge = (severity: string) => {
    switch (severity?.toUpperCase()) {
      case 'CRITICAL':
      case 'HIGH':
        return (
          <span className="px-2 py-0.5 text-xs font-semibold rounded bg-red-950/80 text-red-400 border border-red-800">
            CRITICAL
          </span>
        );
      case 'ELEVATED':
      case 'MEDIUM':
        return (
          <span className="px-2 py-0.5 text-xs font-semibold rounded bg-amber-950/80 text-amber-300 border border-amber-800">
            ELEVATED
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 text-xs font-semibold rounded bg-emerald-950/80 text-emerald-400 border border-emerald-800">
            NOMINAL
          </span>
        );
    }
  };

  const formatTimestamp = (ts: string) => {
    if (!ts) return 'Unknown Time';
    try {
      const date = new Date(ts);
      if (isNaN(date.getTime())) return ts;
      return date.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      });
    } catch {
      return ts;
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/60 backdrop-blur-sm flex justify-end animate-fadeIn">
      {/* Background click to dismiss */}
      <div className="flex-1" onClick={onClose} />

      {/* Drawer Container */}
      <div className="w-full max-w-xl bg-slate-900 border-l border-slate-700/80 shadow-2xl h-full flex flex-col z-10 transition-transform duration-300">
        {/* Drawer Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <span>Network Event Audit Log</span>
              </h2>
              <span className="px-2 py-0.5 text-xs bg-slate-800 border border-slate-700 rounded-full text-slate-300 font-mono">
                {events.length} records
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Chronological log of leak detections, node anomalies, and hydraulic actions
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition"
            title="Close Drawer"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Toolbar: Filters & Actions */}
        <div className="p-3 border-b border-slate-800 bg-slate-950/40 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            {/* Search Input */}
            <input
              type="text"
              placeholder="Search by node, event type, or details..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-cyan-500 placeholder-slate-500"
            />
            {/* Export JSON */}
            <button
              onClick={handleExportJSON}
              className="px-2.5 py-1 text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 hover:text-slate-100 transition whitespace-nowrap"
              title="Export event logs to JSON file"
            >
              Export JSON
            </button>
            {onRefresh && (
              <button
                onClick={onRefresh}
                className="px-2.5 py-1 text-xs font-medium rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 hover:text-slate-100 transition"
                title="Refresh from server"
              >
                Refresh
              </button>
            )}
            {onClearEvents && (
              <button
                onClick={onClearEvents}
                className="px-2.5 py-1 text-xs font-medium rounded bg-slate-900 hover:bg-red-950/60 text-slate-400 hover:text-red-400 border border-slate-800 hover:border-red-900 transition"
                title="Clear local view"
              >
                Clear
              </button>
            )}
          </div>

          {/* Severity Filter Tabs */}
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-400 mr-1 text-[11px]">Filter:</span>
            {(['ALL', 'CRITICAL', 'ELEVATED', 'NORMAL'] as const).map((sev) => (
              <button
                key={sev}
                onClick={() => setFilterSeverity(sev)}
                className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                  filterSeverity === sev
                    ? 'bg-cyan-600 text-white font-semibold'
                    : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>
        </div>

        {/* Event List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filteredEvents.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center p-6 text-slate-500">
              <svg className="w-10 h-10 mb-2 text-slate-600 stroke-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p className="text-sm font-medium text-slate-400">No events matched</p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Inject a leak, change demand, or simulate weather to view live timestamped telemetry events.
              </p>
            </div>
          ) : (
            filteredEvents.map((ev) => {
              const isActiveLeak = activeLeakNodeId && ev.node_id === activeLeakNodeId;
              return (
                <div
                  key={ev.id}
                  className={`p-3 rounded-lg border transition-all ${
                    isActiveLeak
                      ? 'bg-red-950/20 border-red-700/80 shadow-sm'
                      : 'bg-slate-800/60 border-slate-700/60 hover:border-slate-600'
                  }`}
                >
                  {/* Top line: Timestamp + Severity Badge */}
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-slate-400 text-[11px]">
                        {formatTimestamp(ev.timestamp)}
                      </span>
                      {ev.simulation_hour !== undefined && ev.simulation_hour !== null && (
                        <span className="px-1.5 py-0.2 bg-slate-800 text-slate-400 rounded text-[10px] font-mono">
                          Sim H+{ev.simulation_hour}
                        </span>
                      )}
                    </div>
                    {getSeverityBadge(ev.severity)}
                  </div>

                  {/* Main Event Headline */}
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-sm text-slate-200">
                      {ev.event_type.replace(/_/g, ' ')}
                    </span>
                    {ev.node_id && (
                      <span
                        className={`px-2 py-0.5 text-xs font-mono font-bold rounded ${
                          isActiveLeak
                            ? 'bg-red-900/80 text-red-200 border border-red-700 animate-pulse'
                            : 'bg-cyan-950/80 text-cyan-300 border border-cyan-800'
                        }`}
                      >
                        Node {ev.node_id}
                      </span>
                    )}
                  </div>

                  {/* Telemetry Metrics Chips */}
                  {(ev.pressure_drop || ev.leak_area || ev.confidence) && (
                    <div className="flex flex-wrap gap-2 my-2 text-[11px] font-mono">
                      {ev.pressure_drop !== undefined && ev.pressure_drop !== null && (
                        <div className="bg-slate-900/80 px-2 py-0.5 rounded border border-slate-700 text-slate-300">
                          <span className="text-slate-500 mr-1">ΔP:</span>
                          <span className="text-amber-400 font-semibold">
                            -{Math.abs(ev.pressure_drop).toFixed(2)} m
                          </span>
                        </div>
                      )}
                      {ev.leak_area !== undefined && ev.leak_area !== null && ev.leak_area > 0 && (
                        <div className="bg-slate-900/80 px-2 py-0.5 rounded border border-slate-700 text-slate-300">
                          <span className="text-slate-500 mr-1">Area:</span>
                          <span className="text-cyan-400 font-semibold">
                            {(ev.leak_area * 10000).toFixed(1)} cm²
                          </span>
                        </div>
                      )}
                      {ev.confidence !== undefined && ev.confidence !== null && (
                        <div className="bg-slate-900/80 px-2 py-0.5 rounded border border-slate-700 text-slate-300">
                          <span className="text-slate-500 mr-1">Confidence:</span>
                          <span className="text-emerald-400 font-semibold">
                            {formatConfidence(ev.confidence)}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Event Details Text */}
                  <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/40 p-2 rounded border border-slate-800/60 font-sans">
                    {ev.details}
                  </p>
                </div>
              );
            })
          )}
        </div>

        {/* Drawer Footer */}
        <div className="p-3 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between text-xs text-slate-400">
          <span>Active incidents highlighted in red</span>
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 transition font-medium"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useMemo } from 'react';
import type { NetworkNode, NetworkLink, SimulationResults } from '../types';
import { Waves, Activity } from 'lucide-react';

interface NetworkMapProps {
  nodes: NetworkNode[];
  links: NetworkLink[];
  selectedNode: NetworkNode | null;
  onSelectNode: (node: NetworkNode) => void;
  selectedLink: NetworkLink | null;
  onSelectLink: (link: NetworkLink) => void;
  leakNodeId: string | null;
  simulationResults: SimulationResults | null;
  currentTimestep: number;
}

export const NetworkMap: React.FC<NetworkMapProps> = ({
  nodes,
  links,
  selectedNode,
  onSelectNode,
  selectedLink,
  onSelectLink,
  leakNodeId,
  simulationResults,
  currentTimestep,
}) => {
  // Compute coordinate bounds
  const { minX, maxX, minY, maxY, width, height, nodeMap } = useMemo(() => {
    if (nodes.length === 0) {
      return { minX: 0, maxX: 100, minY: 0, maxY: 100, width: 800, height: 600, nodeMap: new Map() };
    }

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const map = new Map<string, NetworkNode>();

    nodes.forEach((n) => {
      map.set(n.id, n);
      if (n.x < minX) minX = n.x;
      if (n.x > maxX) maxX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.y > maxY) maxY = n.y;
    });

    return {
      minX,
      maxX,
      minY,
      maxY,
      width: 900,
      height: 520,
      nodeMap: map,
    };
  }, [nodes]);

  // Coordinate conversion: EPANET has (0,0) at bottom-left, SVG has (0,0) at top-left
  const pad = 70;
  const scaleX = (width - pad * 2) / (maxX - minX || 1);
  const scaleY = (height - pad * 2) / (maxY - minY || 1);

  const getSvgCoords = (x: number, y: number) => {
    return {
      cx: pad + (x - minX) * scaleX,
      cy: height - (pad + (y - minY) * scaleY),
    };
  };

  return (
    <div className="relative w-full h-full min-h-[480px] bg-ink-2 rounded-xl border border-line p-4 flex flex-col overflow-hidden">
      {/* Header info badge */}
      <div className="flex items-center justify-between z-10 mb-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-md bg-ink-3 text-fg-2 border border-line">
            <Waves className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-medium text-fg">Network Topology Visualizer</h3>
            <p className="text-xs text-fg-2">EPANET Net1 Digital Twin Model</p>
          </div>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 text-xs text-fg-2 bg-ink-1 px-3 py-1.5 rounded-lg border border-line">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-sm bg-fg inline-block"></span>
            <span>Reservoir (Source)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-sm bg-fg-3 inline-block"></span>
            <span>Tank</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-accent inline-block"></span>
            <span>Junction</span>
          </div>
          {leakNodeId && (
            <div className="flex items-center gap-1.5 text-breach font-medium">
              <span className="w-2 h-2 rounded-full bg-breach inline-block"></span>
              <span>Active Leak</span>
            </div>
          )}
        </div>
      </div>

      {/* SVG Canvas */}
      <div className="relative flex-1 w-full h-full flex items-center justify-center">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-full select-none"
        >
          <defs>
            {/* Grid Pattern */}
            <pattern id="grid" width="30" height="30" patternUnits="userSpaceOnUse">
              <path d="M 30 0 L 0 0 0 30" fill="none" stroke="rgba(237, 237, 237, 0.035)" strokeWidth="1" />
            </pattern>
          </defs>

          {/* Background Grid */}
          <rect width={width} height={height} fill="url(#grid)" />

          {/* Pipes / Links */}
          <g className="links">
            {links.map((link) => {
              const src = nodeMap.get(link.source);
              const tgt = nodeMap.get(link.target);
              if (!src || !tgt) return null;

              const p1 = getSvgCoords(src.x, src.y);
              const p2 = getSvgCoords(tgt.x, tgt.y);
              const isSelected = selectedLink?.id === link.id;

              // Calculate flow rate at current timestep
              const flowSeries = simulationResults?.flows[link.id];
              const currentFlow = flowSeries ? flowSeries[currentTimestep] || 0 : 0;
              const hasLeakNear = link.source === leakNodeId || link.target === leakNodeId;

              // Pipe midpoint for label
              const midX = (p1.cx + p2.cx) / 2;
              const midY = (p1.cy + p2.cy) / 2;

              return (
                <g
                  key={link.id}
                  onClick={() => onSelectLink(link)}
                  className="cursor-pointer group"
                >
                  {/* Invisible wide stroke for easy clicking */}
                  <line
                    x1={p1.cx}
                    y1={p1.cy}
                    x2={p2.cx}
                    y2={p2.cy}
                    stroke="transparent"
                    strokeWidth="18"
                  />

                  {/* Main Pipe Line */}
                  <line
                    x1={p1.cx}
                    y1={p1.cy}
                    x2={p2.cx}
                    y2={p2.cy}
                    stroke={
                      isSelected
                        ? '#4aa3ff'
                        : hasLeakNear
                        ? '#e5484d'
                        : link.type === 'pump'
                        ? '#e0a340'
                        : '#4a4a50'
                    }
                    strokeWidth={isSelected ? '3' : link.type === 'pump' ? '3' : '2'}
                    strokeDasharray={link.type === 'pump' ? '6 4' : undefined}
                    className="transition-colors duration-200"
                  />

                  {/* Animated flow pulse if simulated */}
                  {simulationResults && Math.abs(currentFlow) > 0.1 && (
                    <line
                      x1={p1.cx}
                      y1={p1.cy}
                      x2={p2.cx}
                      y2={p2.cy}
                      stroke={hasLeakNear ? '#e5484d' : '#4aa3ff'}
                      strokeOpacity={hasLeakNear ? 0.9 : 0.55}
                      strokeWidth={isSelected ? '2' : '1.5'}
                      strokeDasharray="4 12"
                      className="animate-[dash_1.5s_linear_infinite]"
                    />
                  )}

                  {/* Pipe ID / Flow label */}
                  <g transform={`translate(${midX}, ${midY})`}>
                    <rect
                      x="-18"
                      y="-10"
                      width="36"
                      height="20"
                      rx="4"
                      fill="#19191b"
                      stroke={isSelected ? '#4aa3ff' : '#2c2c2f'}
                      strokeWidth="1"
                      className="group-hover:stroke-[#4a4a50] transition-colors"
                    />
                    <text
                      y="3"
                      textAnchor="middle"
                      fill={isSelected ? '#ededed' : '#85858b'}
                      fontSize="10"
                      fontWeight="500"
                      fontFamily="Geist Mono, monospace"
                      className="pointer-events-none"
                    >
                      P{link.id}
                    </text>
                  </g>
                </g>
              );
            })}
          </g>

          {/* Nodes */}
          <g className="nodes">
            {nodes.map((node) => {
              const { cx, cy } = getSvgCoords(node.x, node.y);
              const isSelected = selectedNode?.id === node.id;
              const isLeak = leakNodeId === node.id;

              const pressureSeries = simulationResults?.pressures[node.id];
              const currentPressure = pressureSeries ? pressureSeries[currentTimestep] || 0 : null;

              return (
                <g
                  key={node.id}
                  transform={`translate(${cx}, ${cy})`}
                  onClick={() => onSelectNode(node)}
                  className="cursor-pointer group"
                >
                  {/* Leak Radar Ping Animation */}
                  {isLeak && (
                    <>
                      <circle r="26" fill="rgba(229, 72, 77, 0.12)" />
                      <circle
                        r="34"
                        fill="none"
                        stroke="#e5484d"
                        strokeWidth="1"
                        opacity="0.35"
                      />
                    </>
                  )}

                  {/* Selection Ring */}
                  {isSelected && (
                    <circle
                      r="20"
                      fill="none"
                      stroke="#ededed"
                      strokeOpacity="0.5"
                      strokeWidth="1.5"
                    />
                  )}

                  {/* Node Shape based on Type */}
                  {node.type === 'reservoir' ? (
                    // Reservoir: Diamond / Rounded Square
                    <rect
                      x="-14"
                      y="-14"
                      width="28"
                      height="28"
                      rx="6"
                      fill="#232325"
                      stroke="#ededed"
                      strokeWidth="1.5"
                    />
                  ) : node.type === 'tank' ? (
                    // Tank: Cylinder / Rounded Rect
                    <rect
                      x="-12"
                      y="-16"
                      width="24"
                      height="32"
                      rx="5"
                      fill="#232325"
                      stroke="#85858b"
                      strokeWidth="1.5"
                    />
                  ) : (
                    // Junction: Circle
                    <circle
                      r={isLeak ? "13" : "10"}
                      fill={isLeak ? "#3a1c1e" : "#16283b"}
                      stroke={isLeak ? "#e5484d" : isSelected ? "#ededed" : "#4aa3ff"}
                      strokeWidth="1.5"
                    />
                  )}

                  {/* Inner glyph icon */}
                  {node.type === 'reservoir' && (
                    <text
                      y="4"
                      textAnchor="middle"
                      fill="#ededed"
                      fontSize="10"
                      fontWeight="500"
                      fontFamily="Geist Mono, monospace"
                    >
                      RES
                    </text>
                  )}
                  {node.type === 'tank' && (
                    <text
                      y="4"
                      textAnchor="middle"
                      fill="#a1a1a6"
                      fontSize="10"
                      fontWeight="500"
                      fontFamily="Geist Mono, monospace"
                    >
                      TK
                    </text>
                  )}
                  {node.type === 'junction' && (
                    <text
                      y="3"
                      textAnchor="middle"
                      fill={isLeak ? "#e5484d" : "#ededed"}
                      fontSize="10"
                      fontWeight="500"
                      fontFamily="Geist Mono, monospace"
                    >
                      {node.id}
                    </text>
                  )}

                  {/* Top Label (Node Name & Pressure) */}
                  <g transform={`translate(0, ${node.type === 'tank' ? -24 : -18})`}>
                    <rect
                      x="-22"
                      y="-12"
                      width="44"
                      height="16"
                      rx="4"
                      fill="#0f0f10"
                      fillOpacity="0.9"
                      stroke={isLeak ? '#e5484d' : isSelected ? '#4aa3ff' : '#2c2c2f'}
                      strokeWidth="1"
                    />
                    <text
                      y="-1"
                      textAnchor="middle"
                      fill={isLeak ? '#e5484d' : '#ededed'}
                      fontSize="10"
                      fontWeight="500"
                    >
                      {node.type === 'junction' ? `J${node.id}` : node.type.toUpperCase()}
                    </text>
                  </g>

                  {/* Bottom Real-time Pressure Value */}
                  {currentPressure !== null && (
                    <g transform="translate(0, 24)">
                      <rect
                        x="-26"
                        y="-10"
                        width="52"
                        height="16"
                        rx="4"
                        fill="#19191b"
                        stroke={isLeak ? '#e5484d' : '#2c2c2f'}
                        strokeWidth="1"
                      />
                      <text
                        y="1"
                        textAnchor="middle"
                        fill={isLeak ? '#e5484d' : '#a1a1a6'}
                        fontSize="10"
                        fontWeight="500"
                        fontFamily="Geist Mono, monospace"
                      >
                        {currentPressure.toFixed(1)} m
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Footer controls hint */}
      <div className="flex items-center justify-between text-xs text-fg-3 pt-2 border-t border-line z-10">
        <span className="flex items-center gap-2">
          <Activity className="w-3.5 h-3.5" /> Click any node or pipe to inspect live hydraulic parameters
        </span>
        <span>Time: Hour {currentTimestep}:00</span>
      </div>
    </div>
  );
};

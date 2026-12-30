import React, { useState } from 'react';
import {
  computeEffectiveStaticFlow,
  computeImbalancePct,
  evaluateCylinderStatus,
  getRecommendedAction,
} from './presets';
import { InjectorState } from './types';

interface DiagnosticsViewProps {
  injectors: InjectorState[];
  pressureBar: number;
  selectedId: number;
  onSelectInjector: (id: number) => void;
  onSnapshotBaseline: () => void;
  onSaveLog: () => void;
}

export const DiagnosticsView: React.FC<DiagnosticsViewProps> = ({
  injectors,
  pressureBar,
  selectedId,
  onSelectInjector,
  onSnapshotBaseline,
  onSaveLog,
}) => {
  const [hoverPw, setHoverPw] = useState<number | null>(null);

  const ratedFlow = injectors[0]?.ratedFlowCc ?? 380;
  const maxChartFlow = ratedFlow * Math.sqrt(Math.max(1, pressureBar) / 3.0) * 1.15;

  const beforeFlows = injectors.map((i) => i.baselineFlowCc);
  const currentFlows = injectors.map((i) => computeEffectiveStaticFlow(i, 3.0));
  const beforeImb = computeImbalancePct(beforeFlows);
  const currentImb = computeImbalancePct(currentFlows);
  const avgFlow = currentFlows.reduce((a, b) => a + b, 0) / Math.max(1, currentFlows.length);
  const avgBefore = beforeFlows.reduce((a, b) => a + b, 0) / Math.max(1, beforeFlows.length);
  const avgCarbon = injectors.reduce((a, b) => a + b.carbonLevel, 0) / Math.max(1, injectors.length);
  const avgBeforeCarbon = injectors.reduce((a, b) => a + b.baselineCarbon, 0) / Math.max(1, injectors.length);

  // Pulse-width linearity curve points (1.0 ms to 12.0 ms)
  const pwPoints = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const linW = 540;
  const linH = 220;
  const padL = 48;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = linW - padL - padR;
  const plotH = linH - padT - padB;

  const maxDeliveredAt12 = (ratedFlow / 60) * ((2400 / 120) * 12 / 1000) * 1000; // mm³ or mL/1000 shots
  const calcShotVolumeUl = (inj: InjectorState, pw: number) => {
    const effMs = Math.max(0, pw - inj.deadTimeMs);
    const staticCcPerSec = computeEffectiveStaticFlow(inj, pressureBar) / 60;
    return staticCcPerSec * (effMs / 1000) * 1000; // microliters per pulse
  };
  const maxYUl = Math.max(
    10,
    ...injectors.map((i) => calcShotVolumeUl(i, 12)),
    (ratedFlow / 60) * 0.012 * 1000
  ) * 1.1;

  const mapX = (pw: number) => padL + ((pw - 1) / 11) * plotW;
  const mapY = (ul: number) => padT + plotH - (ul / maxYUl) * plotH;

  const selected = injectors.find((i) => i.id === selectedId) ?? injectors[0];
  const curveColors = ['#F59E0B', '#38BDF8', '#34D399', '#FB7185', '#A78BFA', '#CBD5E1'];

  return (
    <div className="h-full overflow-y-auto bg-[#090C12] p-6 space-y-6">
      {/* Header row with actions */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-100">
            Flow Diagnostics &amp; Recovery
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Compare baseline fouling against current flow rate normalized at 3.0 bar reference pressure.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={onSnapshotBaseline}
            className="px-4 py-2 text-xs font-medium text-slate-200 border border-slate-700 hover:border-slate-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Snapshot Baseline
          </button>
          <button
            onClick={onSaveLog}
            className="px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-500 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Save to Service Log
          </button>
        </div>
      </div>

      {/* Top KPI summary row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-800 divide-y lg:divide-y-0 lg:divide-x divide-slate-800 bg-[#0D121B]">
        <div className="p-4">
          <div className="text-[11px] text-slate-400">Bank Imbalance</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-100">
            {currentImb.toFixed(1)}
            <span className="ml-1 text-xs font-normal text-slate-400">%</span>
          </div>
          <div className={`mt-1 text-xs font-mono tabular-nums ${currentImb <= 5 ? 'text-emerald-400' : 'text-amber-400'}`}>
            Baseline {beforeImb.toFixed(1)}% · Δ {(currentImb - beforeImb).toFixed(1)}%
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-slate-400">Mean Static Flow (3.0 bar)</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-100">
            {avgFlow.toFixed(1)}
            <span className="ml-1 text-xs font-normal text-slate-400">cc/min</span>
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-400">
            Spec {ratedFlow} cc/min · Δ {(avgFlow - avgBefore >= 0 ? '+' : '') + (avgFlow - avgBefore).toFixed(1)}
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-slate-400">Mean Carbon Load</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-100">
            {avgCarbon.toFixed(1)}
            <span className="ml-1 text-xs font-normal text-slate-400">%</span>
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-sky-400">
            Removed {Math.max(0, avgBeforeCarbon - avgCarbon).toFixed(1)}% since baseline
          </div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-slate-400">Bank Tolerance Check</div>
          <div className={`mt-1 font-display text-2xl font-semibold ${
            currentImb <= 5 && injectors.every((i) => i.leakSeverity < 28 && !i.coilFault)
              ? 'text-emerald-400'
              : 'text-amber-400'
          }`}>
            {currentImb <= 5 && injectors.every((i) => i.leakSeverity < 28 && !i.coilFault)
              ? 'Pass'
              : 'Service'}
          </div>
          <div className="mt-1 text-xs font-mono text-slate-400">
            Target ≤ 5.0% Δ · 0 leaks
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Chart 1: Before vs After Flow Balance */}
        <div className="border border-slate-800 bg-[#0D121B] p-5">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Before vs. After Flow Balance</h3>
              <p className="text-xs text-slate-400">Normalized static flow (cc/min @ 3.0 bar)</p>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-mono text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-2.5 h-2.5 bg-slate-600" />
                Before
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-2.5 h-2.5 bg-amber-500" />
                Current
              </span>
            </div>
          </div>

          <div className="mt-4">
            <svg viewBox="0 0 540 220" className="w-full h-[220px] overflow-visible">
              {/* Grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const val = ratedFlow * 1.15 * frac;
                const y = 186 - frac * 160;
                return (
                  <g key={frac}>
                    <line x1={48} y1={y} x2={520} y2={y} stroke="#1E293B" strokeWidth={1} />
                    <text x={40} y={y + 3} textAnchor="end" fill="#64748B" fontSize="10" fontFamily="JetBrains Mono, monospace">
                      {Math.round(val)}
                    </text>
                  </g>
                );
              })}

              {/* Spec reference line */}
              {(() => {
                const specY = 186 - (ratedFlow / (ratedFlow * 1.15)) * 160;
                return (
                  <g>
                    <line x1={48} y1={specY} x2={520} y2={specY} stroke="#10B981" strokeWidth={1} strokeDasharray="4 4" />
                    <text x={518} y={specY - 4} textAnchor="end" fill="#34D399" fontSize="9" fontFamily="JetBrains Mono, monospace">
                      OEM {ratedFlow} cc/min
                    </text>
                  </g>
                );
              })()}

              {/* Bars */}
              {injectors.map((inj, idx) => {
                const groupW = 460 / injectors.length;
                const gx = 54 + groupW * idx + groupW / 2;
                const barW = Math.min(26, groupW * 0.3);
                const maxVal = Math.max(ratedFlow * 1.15, maxChartFlow * 0.1);
                const bH = Math.min(160, (inj.baselineFlowCc / maxVal) * 160);
                const curFlow = computeEffectiveStaticFlow(inj, 3.0);
                const cH = Math.min(160, (curFlow / maxVal) * 160);
                const isSel = inj.id === selectedId;
                return (
                  <g
                    key={inj.id}
                    onClick={() => onSelectInjector(inj.id)}
                    className="cursor-pointer"
                  >
                    <rect x={gx - barW - 2} y={186 - bH} width={barW} height={bH} fill="#475569" />
                    <rect
                      x={gx + 2}
                      y={186 - cH}
                      width={barW}
                      height={cH}
                      fill={isSel ? '#FBBF24' : '#F59E0B'}
                    />
                    <text
                      x={gx}
                      y={204}
                      textAnchor="middle"
                      fill={isSel ? '#FBBF24' : '#CBD5E1'}
                      fontSize="11"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {inj.label}
                    </text>
                    <text
                      x={gx + 2 + barW / 2}
                      y={180 - cH}
                      textAnchor="middle"
                      fill="#F8FAFC"
                      fontSize="9"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {Math.round(curFlow)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Chart 2: Pulse-Width Linearity Curve */}
        <div className="border border-slate-800 bg-[#0D121B] p-5">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Pulse-Width Linearity</h3>
              <p className="text-xs text-slate-400">Shot delivery (µL / pulse) across 1–12 ms @ {pressureBar.toFixed(1)} bar</p>
            </div>
            <div className="text-[11px] font-mono tabular-nums text-amber-400">
              {hoverPw !== null ? `Probe ${hoverPw.toFixed(1)} ms` : 'Hover curve'}
            </div>
          </div>

          <div className="mt-4">
            <svg
              viewBox={`0 0 ${linW} ${linH}`}
              className="w-full h-[220px] cursor-crosshair overflow-visible"
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const relX = ((e.clientX - rect.left) / rect.width) * linW;
                const pw = Math.max(1, Math.min(12, 1 + ((relX - padL) / plotW) * 11));
                setHoverPw(pw);
              }}
              onMouseLeave={() => setHoverPw(null)}
            >
              {/* Grid */}
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const y = padT + plotH * (1 - frac);
                const val = maxYUl * frac;
                return (
                  <g key={frac}>
                    <line x1={padL} y1={y} x2={linW - padR} y2={y} stroke="#1E293B" strokeWidth={1} />
                    <text x={padL - 8} y={y + 3} textAnchor="end" fill="#64748B" fontSize="10" fontFamily="JetBrains Mono, monospace">
                      {val.toFixed(0)}
                    </text>
                  </g>
                );
              })}

              {/* X labels */}
              {[1, 3, 5, 7, 9, 11].map((pw) => (
                <text key={pw} x={mapX(pw)} y={linH - 12} textAnchor="middle" fill="#64748B" fontSize="10" fontFamily="JetBrains Mono, monospace">
                  {pw} ms
                </text>
              ))}

              {/* Curves */}
              {injectors.map((inj, idx) => {
                const d = pwPoints
                  .map((pw, pIdx) => {
                    const x = mapX(pw);
                    const y = mapY(calcShotVolumeUl(inj, pw));
                    return `${pIdx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                  })
                  .join(' ');
                const isSel = inj.id === selectedId;
                return (
                  <path
                    key={inj.id}
                    d={d}
                    fill="none"
                    stroke={curveColors[idx % curveColors.length]}
                    strokeWidth={isSel ? 2.4 : 1.3}
                    strokeOpacity={isSel ? 1 : 0.6}
                  />
                );
              })}

              {/* Ideal reference dashed line */}
              <line
                x1={mapX(1)}
                y1={mapY((ratedFlow / 60) * (1 - 0.7) / 1000 * 1000)}
                x2={mapX(12)}
                y2={mapY((ratedFlow / 60) * (12 - 0.7) / 1000 * 1000)}
                stroke="#94A3B8"
                strokeWidth={1}
                strokeDasharray="4 4"
                opacity={0.45}
              />

              {/* Hover Crosshair */}
              {hoverPw !== null && (
                <g>
                  <line
                    x1={mapX(hoverPw)}
                    y1={padT}
                    x2={mapX(hoverPw)}
                    y2={padT + plotH}
                    stroke="#F59E0B"
                    strokeWidth={1}
                    strokeDasharray="3 3"
                  />
                  {selected && (
                    <>
                      <circle
                        cx={mapX(hoverPw)}
                        cy={mapY(calcShotVolumeUl(selected, hoverPw))}
                        r={4}
                        fill="#F59E0B"
                      />
                      <text
                        x={Math.min(linW - 72, mapX(hoverPw) + 8)}
                        y={Math.max(padT + 14, mapY(calcShotVolumeUl(selected, hoverPw)) - 8)}
                        fill="#FDE68A"
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {selected.label}: {calcShotVolumeUl(selected, hoverPw).toFixed(1)} µL
                      </text>
                    </>
                  )}
                </g>
              )}
            </svg>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] font-mono text-slate-400">
              {injectors.map((inj, idx) => (
                <button
                  key={inj.id}
                  onClick={() => onSelectInjector(inj.id)}
                  className={`flex items-center gap-1.5 cursor-pointer transition-colors ${
                    inj.id === selectedId ? 'text-slate-100' : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  <span
                    className="inline-block w-2.5 h-0.5"
                    style={{ backgroundColor: curveColors[idx % curveColors.length] }}
                  />
                  {inj.label}
                </button>
              ))}
              <span className="text-slate-600 ml-auto">Ref: {maxDeliveredAt12.toFixed(0)} µL max</span>
            </div>
          </div>
        </div>
      </div>

      {/* Per-Cylinder Inspection Table */}
      <div className="border border-slate-800 bg-[#0D121B]">
        <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-100">Cylinder Inspection Matrix</h3>
          <span className="text-xs font-mono text-slate-400">Click row to highlight</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400 font-mono">
              <tr>
                <th className="py-2.5 px-4 font-medium">Cylinder</th>
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 px-3 font-medium text-right">Flow (3 bar)</th>
                <th className="py-2.5 px-3 font-medium text-right">Resistance</th>
                <th className="py-2.5 px-3 font-medium text-right">Dead Time</th>
                <th className="py-2.5 px-3 font-medium text-right">Angle</th>
                <th className="py-2.5 px-3 font-medium text-right">Carbon</th>
                <th className="py-2.5 px-4 font-medium">Recommended Service</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {injectors.map((inj) => {
                const status = evaluateCylinderStatus(inj, avgFlow);
                const flow3 = computeEffectiveStaticFlow(inj, 3.0);
                const isSel = inj.id === selectedId;
                return (
                  <tr
                    key={inj.id}
                    onClick={() => onSelectInjector(inj.id)}
                    className={`cursor-pointer transition-colors ${
                      isSel ? 'bg-amber-500/10' : 'hover:bg-slate-800/35'
                    }`}
                  >
                    <td className="py-2.5 px-4 font-display font-semibold text-slate-100">{inj.label}</td>
                    <td className={`py-2.5 px-3 font-mono ${
                      status === 'Nominal'
                        ? 'text-emerald-400'
                        : status === 'Leaking'
                        ? 'text-rose-400'
                        : status === 'Restricted'
                        ? 'text-amber-400'
                        : 'text-slate-400'
                    }`}>
                      {status}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-200">{flow3.toFixed(1)} cc/min</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-300">{inj.resistanceOhm.toFixed(1)} Ω</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-300">{inj.deadTimeMs.toFixed(2)} ms</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-300">{inj.sprayAngleDeg}°</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-300">{inj.carbonLevel.toFixed(0)}%</td>
                    <td className="py-2.5 px-4 text-slate-400">{getRecommendedAction(inj, avgFlow)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

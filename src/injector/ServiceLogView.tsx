import React, { useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { ServiceLogEntry } from './types';

interface ServiceLogViewProps {
  entries: ServiceLogEntry[];
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onExportCsv: () => void;
}

export const ServiceLogView: React.FC<ServiceLogViewProps> = ({
  entries,
  onDelete,
  onClearAll,
  onExportCsv,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div className="h-full overflow-y-auto bg-[#090C12] p-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-100">
            Service Log
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Recorded bench runs and cleaning cycles stored locally on this workstation.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {entries.length > 0 && (
            <>
              <button
                onClick={onExportCsv}
                className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-200 border border-slate-700 hover:border-slate-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
              <button
                onClick={onClearAll}
                className="px-4 py-2 text-xs font-medium text-rose-400 border border-slate-800 hover:border-rose-500/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Clear Log
              </button>
            </>
          )}
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="border border-slate-800 bg-[#0D121B] py-20 px-6 text-center">
          <p className="font-display text-lg text-slate-200">No service runs recorded yet</p>
          <p className="mt-2 text-sm text-slate-400 max-w-md mx-auto">
            Run a test or ultrasonic cleaning cycle and click Save to Service Log from the Diagnostics screen to record pre/post imbalance results.
          </p>
        </div>
      ) : (
        <div className="border border-slate-800 bg-[#0D121B] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-slate-400 font-mono">
              <tr>
                <th className="py-3 px-4 font-medium">Timestamp</th>
                <th className="py-3 px-3 font-medium">Preset</th>
                <th className="py-3 px-3 font-medium">Operation</th>
                <th className="py-3 px-3 font-medium text-right">Imbalance</th>
                <th className="py-3 px-3 font-medium text-right">Mean Flow</th>
                <th className="py-3 px-3 font-medium text-right">Carbon Removed</th>
                <th className="py-3 px-3 font-medium">Verdict</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {entries.map((entry) => {
                const isExpanded = expandedId === entry.id;
                return (
                  <React.Fragment key={entry.id}>
                    <tr
                      onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                      className="cursor-pointer hover:bg-slate-800/35 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                        {entry.timestamp}
                      </td>
                      <td className="py-3 px-3 text-slate-100 whitespace-nowrap">{entry.presetName}</td>
                      <td className="py-3 px-3 text-slate-400 whitespace-nowrap">{entry.operation}</td>
                      <td className="py-3 px-3 font-mono tabular-nums text-right text-slate-200 whitespace-nowrap">
                        {entry.beforeImbalancePct.toFixed(1)}% → {entry.afterImbalancePct.toFixed(1)}%
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-right text-slate-200 whitespace-nowrap">
                        {entry.avgFlowBeforeCc.toFixed(0)} → {entry.avgFlowAfterCc.toFixed(0)} cc/min
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-right text-sky-400 whitespace-nowrap">
                        {entry.carbonRemovedPct.toFixed(1)}%
                      </td>
                      <td
                        className={`py-3 px-3 font-mono font-semibold whitespace-nowrap ${
                          entry.verdict === 'Pass'
                            ? 'text-emerald-400'
                            : entry.verdict === 'Review'
                            ? 'text-amber-400'
                            : 'text-rose-400'
                        }`}
                      >
                        {entry.verdict}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onDelete(entry.id);
                          }}
                          title="Delete record"
                          className="p-1.5 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-[#090C12]">
                        <td colSpan={8} className="px-6 py-4">
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4 text-xs font-mono">
                            {entry.injectorsSnapshot.map((snap) => (
                              <div key={snap.label} className="border-t border-slate-800 pt-2">
                                <div className="text-slate-200 font-semibold">{snap.label}</div>
                                <div className="text-slate-400 tabular-nums mt-0.5">{snap.flowCc.toFixed(1)} cc/min</div>
                                <div className="text-slate-500 tabular-nums">{snap.carbonLevel.toFixed(0)}% carbon</div>
                                <div className="text-slate-500 tabular-nums">{snap.resistanceOhm.toFixed(1)} Ω · {snap.status}</div>
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

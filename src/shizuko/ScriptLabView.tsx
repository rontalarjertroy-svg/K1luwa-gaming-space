import React, { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import {
  generateApplyScript,
  generateOneLineAdb,
  generateRestoreScript,
} from './scriptGenerator';
import { GameEntry, TunerConfig } from './types';

interface ScriptLabViewProps {
  config: TunerConfig;
  activeGame: GameEntry;
}

type ScriptTab = 'apply' | 'restore' | 'oneline' | 'guide';

export const ScriptLabView: React.FC<ScriptLabViewProps> = ({ config, activeGame }) => {
  const [tab, setTab] = useState<ScriptTab>('apply');
  const [copied, setCopied] = useState(false);

  const applyScript = generateApplyScript(config, activeGame);
  const restoreScript = generateRestoreScript(config, activeGame);
  const oneLineAdb = generateOneLineAdb(config, activeGame);

  const activeText =
    tab === 'apply' ? applyScript : tab === 'restore' ? restoreScript : oneLineAdb;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored in locked frames
    }
  };

  const handleDownload = () => {
    const slug = activeGame.packageName.replace(/[^a-z0-9.]/gi, '_') || 'game';
    const filename =
      tab === 'restore' ? `shizuko_restore_${slug}.sh` : `shizuko_apply_${slug}.sh`;
    const blob = new Blob([tab === 'restore' ? restoreScript : applyScript], {
      type: 'text/x-shellscript',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-full overflow-y-auto bg-[#080B10]">
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-6 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-100">
              Script Lab
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Generated {config.privilege === 'root' ? 'Root' : config.privilege === 'adb' ? 'ADB' : 'Shizuku'} commands for <span className="text-slate-200">{activeGame.name}</span>.
            </p>
          </div>
          {tab !== 'guide' && (
            <div className="flex items-center gap-2">
              <button
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-500 hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy Script'}
              </button>
              {tab !== 'oneline' && (
                <button
                  onClick={handleDownload}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 border border-slate-700 hover:border-slate-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download .sh
                </button>
              )}
            </div>
          )}
        </div>

        {/* Mode tabs */}
        <div className="flex items-center gap-1 border border-slate-800 bg-[#0D121B] p-1 w-fit overflow-x-auto max-w-full">
          {(
            [
              { id: 'apply', label: 'Apply Script' },
              { id: 'restore', label: 'Restore Defaults' },
              { id: 'oneline', label: 'One-Line ADB' },
              { id: 'guide', label: 'Setup Guide' },
            ] as Array<{ id: ScriptTab; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                tab === item.id
                  ? 'bg-slate-800 text-emerald-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'guide' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="border border-slate-800 bg-[#0D121B] p-5 space-y-3">
              <h2 className="font-display text-base font-semibold text-sky-300">
                Using Shizuku (No Root Required)
              </h2>
              <ol className="space-y-2.5 text-sm text-slate-300 list-decimal list-inside leading-relaxed">
                <li>Install <span className="text-slate-100 font-medium">Shizuku</span> from Google Play or GitHub and enable Developer Options on Android.</li>
                <li>Turn on <span className="text-slate-100 font-medium">Wireless Debugging</span> and pair Shizuku using the 6-digit pairing code.</li>
                <li>Tap <span className="text-slate-100 font-medium">Start</span> inside Shizuku until the service reports running.</li>
                <li>Open <span className="text-slate-100 font-medium">aShell</span>, <span className="text-slate-100 font-medium">Brevent</span>, or <span className="text-slate-100 font-medium">Termux + rish</span> and grant it Shizuku permission.</li>
                <li>Paste the Apply Script before gaming, and run Restore Defaults afterward so display DPI and battery return to normal.</li>
              </ol>
            </div>

            <div className="border border-slate-800 bg-[#0D121B] p-5 space-y-3">
              <h2 className="font-display text-base font-semibold text-amber-300">
                Using Root (Magisk / KernelSU)
              </h2>
              <ol className="space-y-2.5 text-sm text-slate-300 list-decimal list-inside leading-relaxed">
                <li>Download both <span className="font-mono text-xs text-slate-200">apply.sh</span> and <span className="font-mono text-xs text-slate-200">restore.sh</span> to your Downloads folder.</li>
                <li>Open Termux or MT Manager and run <span className="font-mono text-xs text-amber-300">su -c sh /sdcard/Download/shizuko_apply_*.sh</span>.</li>
                <li>Root mode also writes the chosen CPU governor and disables block I/O statistics overhead for lower frame-time jitter.</li>
                <li>Always keep the Restore Defaults script handy to revert <span className="font-mono text-xs text-slate-200">wm size</span> and return CPU scaling to <span className="font-mono text-xs text-slate-200">schedutil</span>.</li>
              </ol>
            </div>

            <div className="md:col-span-2 border border-slate-800 bg-[#0D121B] p-5 space-y-2">
              <h3 className="text-sm font-semibold text-slate-100">Browser Execution Note</h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Web apps cannot modify Android system settings or call Shizuku/Root APIs directly from a browser sandbox. Shizuko Space builds verified, reversible shell scripts matching your exact display resolution, package name, and smoothness profile so you can run them safely inside your own shell tool.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="border border-slate-800 bg-[#0B0F17] overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800 bg-[#0E131D] text-xs font-mono text-slate-400">
                <span>
                  {tab === 'apply'
                    ? `shizuko_apply_${activeGame.id}.sh`
                    : tab === 'restore'
                    ? `shizuko_restore_${activeGame.id}.sh`
                    : 'adb-command.txt'}
                </span>
                <span>{activeText.split('\n').length} lines</span>
              </div>
              <pre className="p-4 overflow-x-auto text-xs leading-relaxed font-mono text-emerald-300/95 select-all whitespace-pre">
                {activeText}
              </pre>
            </div>

            <p className="text-xs text-slate-500">
              {tab === 'restore'
                ? 'Run this script after your session to reset display size, DPI, refresh rate locks, animations, and governor settings.'
                : 'Tip: If your screen looks clipped after changing DPI, run "wm size reset && wm density reset" over ADB or Shizuku.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

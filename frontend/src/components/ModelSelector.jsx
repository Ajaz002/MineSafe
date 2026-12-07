import React from 'react';
import { Cpu, Zap, AlertCircle } from 'lucide-react';

const MODEL_OPTIONS = [
  {
    id: 'yolo11s',
    name: 'YOLO11s',
    badge: 'DEFAULT',
    subtitle: '75.98% Val mAP@50 • ~21 ms GPU / ~83 ms CPU',
    icon: Zap,
  },
  {
    id: 'rtdetr',
    name: 'RT-DETR-L',
    badge: 'TRANSFORMER v2',
    subtitle: '55.37% Val mAP@50 (NMS) • ~43 ms GPU / ~467 ms CPU',
    icon: Cpu,
  },
];

export default function ModelSelector({
  selectedModel = 'yolo11s',
  onChange,
  availableModels = [],
  disabled = false,
  compact = false,
}) {
  const statusMap = {};
  (availableModels || []).forEach((m) => {
    statusMap[m.id] = m;
  });

  const selectedRuntime = statusMap[selectedModel];
  const isSelectedUnavailable = selectedRuntime && selectedRuntime.available === false;

  return (
    <div className="space-y-1.5 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <span className="text-[11px] font-bold text-[#78827D] uppercase tracking-wider shrink-0">
          Detection Model:
        </span>
        <div className="grid grid-cols-2 sm:inline-flex w-full sm:w-auto rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] p-1 border border-[#E2E8E5] dark:border-[#24302B] gap-1">
          {MODEL_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const runtime = statusMap[opt.id];
            const isUnavailable = runtime && runtime.available === false;
            const isActive = selectedModel === opt.id;

            return (
              <button
                key={opt.id}
                type="button"
                disabled={disabled || isUnavailable}
                onClick={() => onChange && onChange(opt.id)}
                title={isUnavailable ? (runtime?.reason || 'Model unavailable on current server') : opt.subtitle}
                className={`flex items-center justify-center sm:justify-start gap-1.5 px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold transition-all min-w-0 ${
                  isActive
                    ? 'bg-[#173D35] text-white dark:bg-[#2DD4BF] dark:text-[#111715] shadow-sm'
                    : isUnavailable
                    ? 'text-[#78827D]/50 cursor-not-allowed'
                    : 'text-[#78827D] hover:text-[#202A27] dark:hover:text-[#F5F7F6]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{opt.name}</span>
                {!compact && (
                  <span
                    className={`hidden xs:inline-block sm:inline-block text-[9px] px-1.5 py-0.2 rounded font-mono font-bold shrink-0 ${
                      isActive
                        ? 'bg-white/20 text-white dark:bg-black/20 dark:text-[#111715]'
                        : 'bg-[#E2E8E5] dark:bg-[#24302B] text-[#78827D]'
                    }`}
                  >
                    {opt.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {!compact && (
        <div className="text-[11px] text-[#78827D] flex items-start gap-1.5">
          {isSelectedUnavailable ? (
            <span className="text-[#E6A23C] flex items-center gap-1 font-medium">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              {selectedRuntime.reason || 'Selected model unavailable on this backend.'}
            </span>
          ) : selectedModel === 'rtdetr' ? (
            <span>
              Using <strong className="text-[#202A27] dark:text-[#F5F7F6]">RT-DETR-L v2</strong> (13-epoch transformer + NMS deduplication; 55.37% Val mAP@50, ~43 ms GPU / ~467 ms CPU).
            </span>
          ) : (
            <span>
              Using <strong className="text-[#202A27] dark:text-[#F5F7F6]">YOLO11s</strong> (recommended default — 75.98% Val mAP@50 and ~21 ms GPU / ~83 ms CPU speed).
            </span>
          )}
        </div>
      )}
    </div>
  );
}

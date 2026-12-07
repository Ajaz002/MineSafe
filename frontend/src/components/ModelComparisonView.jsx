import React, { useState, useEffect } from 'react';
import {
  GitCompare,
  Cpu,
  Zap,
  AlertTriangle,
  HardDrive,
  Info,
  RefreshCw,
  BookOpen,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { fetchModelComparisonAPI } from '../api/client';

export default function ModelComparisonView({ selectedModel, onSelectModel }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeSplit, setActiveSplit] = useState('validation_split'); // 'validation_split' | 'test_split'
  const [rtdetrMode, setRtdetrMode] = useState('rtdetr_nms'); // 'rtdetr_nms' | 'rtdetr'

  useEffect(() => {
    fetchModelComparisonAPI()
      .then((res) => {
        if (!res) {
          setError('Could not load model comparison metrics from the backend.');
        } else {
          setData(res);
          if (!res.validation_split?.rtdetr_nms) {
            setRtdetrMode('rtdetr');
          }
        }
        setLoading(false);
      })
      .catch(() => {
        setError('Could not load model comparison metrics from the backend.');
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 flex items-center justify-center gap-2 text-xs text-[#78827D]">
        <RefreshCw className="w-4 h-4 animate-spin" />
        <span>Loading verified AI evaluation benchmarks...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="p-5 rounded-2xl bg-[#D9534F]/10 border border-[#D9534F]/30 text-[#D9534F] text-xs">
          {error || 'Benchmark metrics unavailable.'}
        </div>
      </div>
    );
  }

  const splitData = data[activeSplit];
  const yoloEval = splitData.yolo11s;
  const hasNmsVariant = Boolean(splitData.rtdetr_nms);
  const effectiveRtdetrKey = hasNmsVariant && rtdetrMode === 'rtdetr_nms' ? 'rtdetr_nms' : 'rtdetr';
  const rtdetrEval = splitData[effectiveRtdetrKey];
  const rtdetrRaw = splitData.rtdetr;

  const yoloTrain = data.training_summary?.yolo11s || {};
  const rtdetrTrain = data.training_summary?.rtdetr || {};
  const latency = data.latency_benchmark || {};
  const ram = data.ram_profiles_cpu || {};

  const pct = (v) => (v === null || v === undefined ? 'N/A' : `${(v * 100).toFixed(2)}%`);

  const detChartLabel =
    effectiveRtdetrKey === 'rtdetr_nms' ? 'RT-DETR-L (NMS)' : 'RT-DETR-L (Raw)';

  const detectionMetricsChart = [
    {
      metric: 'Precision',
      YOLO11s: Number((yoloEval.overall.precision * 100).toFixed(2)),
      [detChartLabel]: Number((rtdetrEval.overall.precision * 100).toFixed(2)),
    },
    {
      metric: 'Recall',
      YOLO11s: Number((yoloEval.overall.recall * 100).toFixed(2)),
      [detChartLabel]: Number((rtdetrEval.overall.recall * 100).toFixed(2)),
    },
    {
      metric: 'mAP@50',
      YOLO11s: Number((yoloEval.overall.mAP50 * 100).toFixed(2)),
      [detChartLabel]: Number((rtdetrEval.overall.mAP50 * 100).toFixed(2)),
    },
    {
      metric: 'mAP@50-95',
      YOLO11s: Number((yoloEval.overall.mAP50_95 * 100).toFixed(2)),
      [detChartLabel]: Number((rtdetrEval.overall.mAP50_95 * 100).toFixed(2)),
    },
  ];

  const speedChartData = [
    {
      hardware: 'CPU (FPS)',
      YOLO11s: latency.yolo11s?.cpu?.fps || 0,
      'RT-DETR-L': latency.rtdetr?.cpu?.fps || 0,
    },
    {
      hardware: 'GPU (FPS)',
      YOLO11s: latency.yolo11s?.gpu?.fps || 0,
      'RT-DETR-L': latency.rtdetr?.gpu?.fps || 0,
    },
  ];

  const classOrder = [
    'person',
    'helmet',
    'no_helmet',
    'vest',
    'no_vest',
    'gloves',
    'no_gloves',
    'goggles',
    'no_goggle',
    'boots',
    'no_boots',
    'mask',
    'forklift',
  ];

  const runtimeCatalog = {};
  (data.runtime_models || []).forEach((m) => {
    runtimeCatalog[m.id] = m;
  });

  const yoloDeltaRam = (
    (ram.yolo11s?.peak_rss_mb || 0) - (ram.yolo11s?.stages?.[0]?.rss_mb || 0)
  ).toFixed(1);
  const rtdetrDeltaRam = (
    (ram.rtdetr?.peak_rss_mb || 0) - (ram.rtdetr?.stages?.[0]?.rss_mb || 0)
  ).toFixed(1);

  return (
    <div className="space-y-5 sm:space-y-6 max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 animate-fade-in">
      {/* Header Banner */}
      <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl p-4 sm:p-6 shadow-soft flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#173D35]/10 dark:bg-[#2DD4BF]/10 text-[#173D35] dark:text-[#2DD4BF] text-[11px] font-bold tracking-wide uppercase mb-2">
            <GitCompare className="w-3.5 h-3.5 shrink-0" />
            Controlled AI Benchmark (640&times;640 Input)
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#202A27] dark:text-[#F5F7F6]">
            Model Evaluation: YOLO11s vs RT-DETR-L
          </h1>
          <p className="text-xs text-[#78827D] mt-1">
            Reproducible Precision, Recall, mAP, Latency, and Memory benchmarks executed under identical dataset splits ({data.generated_at}).
          </p>
        </div>

        {/* Controls: Split + RT-DETR Postprocessing Toggle */}
        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 shrink-0">
          <div className="grid grid-cols-2 sm:inline-flex rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] p-1 border border-[#E2E8E5] dark:border-[#24302B] gap-1">
            <button
              onClick={() => setActiveSplit('validation_split')}
              className={`px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-all ${
                activeSplit === 'validation_split'
                  ? 'bg-[#173D35] text-white dark:bg-[#2DD4BF] dark:text-[#111715]'
                  : 'text-[#78827D] hover:text-[#202A27] dark:hover:text-[#F5F7F6]'
              }`}
            >
              Validation (1,985 • 13 Cls)
            </button>
            <button
              onClick={() => setActiveSplit('test_split')}
              className={`px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-all ${
                activeSplit === 'test_split'
                  ? 'bg-[#173D35] text-white dark:bg-[#2DD4BF] dark:text-[#111715]'
                  : 'text-[#78827D] hover:text-[#202A27] dark:hover:text-[#F5F7F6]'
              }`}
            >
              Test (872 • 7 Cls)
            </button>
          </div>

          {hasNmsVariant && (
            <div className="grid grid-cols-2 sm:inline-flex rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] p-1 border border-[#E2E8E5] dark:border-[#24302B] gap-1">
              <button
                onClick={() => setRtdetrMode('rtdetr_nms')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                  rtdetrMode === 'rtdetr_nms'
                    ? 'bg-[#173D35] text-white dark:bg-[#2DD4BF] dark:text-[#111715]'
                    : 'text-[#78827D] hover:text-[#202A27] dark:hover:text-[#F5F7F6]'
                }`}
              >
                RT-DETR + NMS (Active)
              </button>
              <button
                onClick={() => setRtdetrMode('rtdetr')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                  rtdetrMode === 'rtdetr'
                    ? 'bg-[#E6A23C] text-white'
                    : 'text-[#78827D] hover:text-[#202A27] dark:hover:text-[#F5F7F6]'
                }`}
              >
                Raw v2 DETR
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Zero Test Instances Notice */}
      {activeSplit === 'test_split' && yoloEval.zero_instance_classes?.length > 0 && (
        <div className="p-4 rounded-xl bg-[#E6A23C]/10 border border-[#E6A23C]/30 text-xs text-[#202A27] dark:text-[#F5F7F6] flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-[#E6A23C] shrink-0 mt-0.5" />
          <div>
            <strong className="font-semibold">Six Classes Have Zero Holdout Test Ground-Truth Instances:</strong>{' '}
            <span className="font-mono text-[11px]">{yoloEval.zero_instance_classes.join(', ')}</span> do not appear in the 872-image holdout test labels, so their per-class test scores are reported transparently as <span className="font-mono font-semibold">N/A</span>. Switch to <strong>Validation (1,985)</strong> to evaluate all 13 classes.
          </div>
        </div>
      )}

      {/* Side-by-Side Architecture Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
        {/* YOLO11s Card */}
        <div className="bg-white dark:bg-[#19221F] border-2 border-[#173D35] dark:border-[#2DD4BF] rounded-2xl p-4 sm:p-6 shadow-soft space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#B8D8C5]/40 text-[#173D35] dark:bg-[#213B32] dark:text-[#2DD4BF] text-[10px] font-bold font-mono">
                  <Zap className="w-3 h-3" /> PRODUCTION DEFAULT
                </span>
                {selectedModel === 'yolo11s' && (
                  <span className="text-[10px] font-bold text-[#173D35] dark:text-[#2DD4BF] font-mono">
                    [SELECTED]
                  </span>
                )}
              </div>
              <h2 className="text-xl font-bold text-[#202A27] dark:text-[#F5F7F6]">YOLO11s</h2>
              <p className="text-xs text-[#78827D]">{yoloTrain.architecture}</p>
            </div>
            {onSelectModel && (
              <button
                onClick={() => onSelectModel('yolo11s')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                  selectedModel === 'yolo11s'
                    ? 'bg-[#173D35] text-white dark:bg-[#2DD4BF] dark:text-[#111715]'
                    : 'bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] text-[#202A27] dark:text-[#F5F7F6]'
                }`}
              >
                {selectedModel === 'yolo11s' ? 'Active Default' : 'Select YOLO11s'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
              <span className="text-[10px] text-[#78827D] block">Precision</span>
              <span className="text-base font-bold font-mono text-[#173D35] dark:text-[#2DD4BF]">
                {pct(yoloEval.overall.precision)}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
              <span className="text-[10px] text-[#78827D] block">Recall</span>
              <span className="text-base font-bold font-mono text-[#173D35] dark:text-[#2DD4BF]">
                {pct(yoloEval.overall.recall)}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
              <span className="text-[10px] text-[#78827D] block">mAP@50</span>
              <span className="text-base font-bold font-mono text-[#173D35] dark:text-[#2DD4BF]">
                {pct(yoloEval.overall.mAP50)}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
              <span className="text-[10px] text-[#78827D] block">mAP@50–95</span>
              <span className="text-base font-bold font-mono text-[#173D35] dark:text-[#2DD4BF]">
                {pct(yoloEval.overall.mAP50_95)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] text-[#78827D] pt-1">
            <div>Epochs: <strong className="text-[#202A27] dark:text-[#F5F7F6] font-mono">{yoloTrain.epochs_trained}</strong></div>
            <div>Params: <strong className="text-[#202A27] dark:text-[#F5F7F6] font-mono">{yoloTrain.parameters}</strong></div>
            <div>Weights: <strong className="text-[#202A27] dark:text-[#F5F7F6] font-mono">{yoloTrain.checkpoint_mb} MB</strong></div>
            <div>CPU Speed: <strong className="text-[#202A27] dark:text-[#F5F7F6] font-mono">{latency.yolo11s?.cpu?.mean_latency_ms} ms ({latency.yolo11s?.cpu?.fps} FPS)</strong></div>
            <div>GPU Speed: <strong className="text-[#202A27] dark:text-[#F5F7F6] font-mono">{latency.yolo11s?.gpu?.mean_latency_ms} ms ({latency.yolo11s?.gpu?.fps} FPS)</strong></div>
            <div>RAM Delta: <strong className="text-[#202A27] dark:text-[#F5F7F6] font-mono">+{yoloDeltaRam} MB</strong></div>
          </div>
        </div>

        {/* RT-DETR-L Card */}
        <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl p-4 sm:p-6 shadow-soft space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E6A23C]/15 text-[#E6A23C] text-[10px] font-bold font-mono">
                  <Cpu className="w-3 h-3" /> V2 FINE-TUNED {effectiveRtdetrKey === 'rtdetr_nms' ? '+ NMS' : '(RAW)'}
                </span>
                {selectedModel === 'rtdetr' && (
                  <span className="text-[10px] font-bold text-[#173D35] dark:text-[#2DD4BF] font-mono">
                    [SELECTED]
                  </span>
                )}
              </div>
              <h2 className="text-xl font-bold text-[#202A27] dark:text-[#F5F7F6]">RT-DETR-L</h2>
              <p className="text-xs text-[#78827D]">{rtdetrTrain.architecture}</p>
            </div>
            {onSelectModel && (
              <button
                disabled={runtimeCatalog.rtdetr && runtimeCatalog.rtdetr.available === false}
                onClick={() => onSelectModel('rtdetr')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                  runtimeCatalog.rtdetr && runtimeCatalog.rtdetr.available === false
                    ? 'bg-[#E2E8E5] text-[#78827D] cursor-not-allowed'
                    : selectedModel === 'rtdetr'
                    ? 'bg-[#173D35] text-white dark:bg-[#2DD4BF] dark:text-[#111715]'
                    : 'bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] text-[#202A27] dark:text-[#F5F7F6]'
                }`}
              >
                {selectedModel === 'rtdetr' ? 'Selected' : 'Select RT-DETR-L'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
              <span className="text-[10px] text-[#78827D] block">Precision</span>
              <span className="text-base font-bold font-mono text-[#202A27] dark:text-[#F5F7F6]">
                {pct(rtdetrEval.overall.precision)}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
              <span className="text-[10px] text-[#78827D] block">Recall</span>
              <span className="text-base font-bold font-mono text-[#202A27] dark:text-[#F5F7F6]">
                {pct(rtdetrEval.overall.recall)}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
              <span className="text-[10px] text-[#78827D] block">mAP@50</span>
              <span className="text-base font-bold font-mono text-[#202A27] dark:text-[#F5F7F6]">
                {pct(rtdetrEval.overall.mAP50)}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
              <span className="text-[10px] text-[#78827D] block">mAP@50–95</span>
              <span className="text-base font-bold font-mono text-[#202A27] dark:text-[#F5F7F6]">
                {pct(rtdetrEval.overall.mAP50_95)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] text-[#78827D] pt-1">
            <div>Epochs: <strong className="text-[#202A27] dark:text-[#F5F7F6] font-mono">{rtdetrTrain.epochs_trained}</strong></div>
            <div>Params: <strong className="text-[#202A27] dark:text-[#F5F7F6] font-mono">{rtdetrTrain.parameters}</strong></div>
            <div>Weights: <strong className="text-[#202A27] dark:text-[#F5F7F6] font-mono">{rtdetrTrain.checkpoint_mb} MB</strong></div>
            <div>CPU Speed: <strong className="text-[#202A27] dark:text-[#F5F7F6] font-mono">{latency.rtdetr?.cpu?.mean_latency_ms} ms ({latency.rtdetr?.cpu?.fps} FPS)</strong></div>
            <div>GPU Speed: <strong className="text-[#202A27] dark:text-[#F5F7F6] font-mono">{latency.rtdetr?.gpu?.mean_latency_ms} ms ({latency.rtdetr?.gpu?.fps} FPS)</strong></div>
            <div>RAM Delta: <strong className="text-[#D9534F] font-mono">+{rtdetrDeltaRam} MB</strong></div>
          </div>

          {hasNmsVariant && (
            <div className="text-[11px] text-[#78827D] bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] rounded-xl px-3 py-2">
              <strong className="text-[#202A27] dark:text-[#F5F7F6]">v2 Fine-Tuning + NMS Note:</strong>{' '}
              Fine-tuned for 8 additional epochs beyond the 5-epoch v1 baseline (raw mAP@50: {pct(rtdetrRaw.overall.mAP50)}). Enabling per-class NMS postprocessing removes duplicate overlapping decoder boxes, raising measured {activeSplit === 'validation_split' ? 'Validation' : 'Test'} mAP@50 to <strong>{pct(splitData.rtdetr_nms.overall.mAP50)}</strong> without altering weights.
            </div>
          )}
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
        <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 sm:p-6 rounded-2xl shadow-soft min-w-0">
          <h3 className="text-sm font-bold text-[#202A27] dark:text-[#F5F7F6] mb-1">
            Detection Quality Metrics (%)
          </h3>
          <p className="text-xs text-[#78827D] mb-4">
            Measured on {activeSplit === 'validation_split' ? 'Validation Split (1,985 imgs)' : 'Holdout Test Split (872 imgs)'} at 640&times;640
          </p>
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={detectionMetricsChart} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E5" opacity={0.4} />
                <XAxis dataKey="metric" tick={{ fontSize: 11, fill: '#78827D' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#78827D' }} unit="%" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="YOLO11s" fill="#173D35" radius={[6, 6, 0, 0]} />
                <Bar dataKey={detChartLabel} fill="#E6A23C" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 sm:p-6 rounded-2xl shadow-soft min-w-0">
          <h3 className="text-sm font-bold text-[#202A27] dark:text-[#F5F7F6] mb-1">
            Inference Throughput Benchmark (FPS)
          </h3>
          <p className="text-xs text-[#78827D] mb-4">
            Measured mean throughput across 7 sample scenes (higher FPS = faster responsiveness)
          </p>
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={speedChartData} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E5" opacity={0.4} />
                <XAxis dataKey="hardware" tick={{ fontSize: 11, fill: '#78827D' }} />
                <YAxis tick={{ fontSize: 11, fill: '#78827D' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="YOLO11s" fill="#173D35" radius={[6, 6, 0, 0]} />
                <Bar dataKey="RT-DETR-L" fill="#E6A23C" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Per-Class Comparison Table */}
      <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl shadow-soft overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#E2E8E5] dark:border-[#24302B]">
          <h3 className="text-sm font-bold text-[#202A27] dark:text-[#F5F7F6]">
            Per-Class Evaluation Breakdown ({activeSplit === 'validation_split' ? 'Validation Split' : 'Test Split'})
          </h3>
          <p className="text-xs text-[#78827D] mt-0.5">
            Class-by-class Precision, Recall, and mAP@50 across the 13 MineSafe classes ({detChartLabel} vs YOLO11s).
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[680px]">
            <thead className="bg-[#F5F7F6] dark:bg-[#141C19] border-b border-[#E2E8E5] dark:border-[#24302B] text-[#78827D] uppercase font-bold text-[10px]">
              <tr>
                <th className="px-4 py-3">Class</th>
                <th className="px-4 py-3">GT Boxes</th>
                <th className="px-4 py-3">YOLO11s P</th>
                <th className="px-4 py-3">YOLO11s R</th>
                <th className="px-4 py-3">YOLO11s mAP@50</th>
                <th className="px-4 py-3">RT-DETR P</th>
                <th className="px-4 py-3">RT-DETR R</th>
                <th className="px-4 py-3">RT-DETR mAP@50</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8E5] dark:divide-[#24302B]">
              {classOrder.map((clsName) => {
                const yRow = yoloEval.per_class[clsName];
                const rRow = rtdetrEval.per_class[clsName];
                const unEval = !yRow?.evaluated;
                return (
                  <tr key={clsName} className="hover:bg-[#F5F7F6]/60 dark:hover:bg-[#141C19]/60">
                    <td className="px-4 py-2.5 font-mono font-bold text-[#202A27] dark:text-[#F5F7F6]">
                      {clsName}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[#78827D]">{yRow?.instances ?? 0}</td>
                    {unEval ? (
                      <td colSpan={6} className="px-4 py-2.5 text-[#78827D] italic">
                        N/A — 0 ground-truth instances in test split
                      </td>
                    ) : (
                      <>
                        <td className="px-4 py-2.5 font-mono">{pct(yRow.precision)}</td>
                        <td className="px-4 py-2.5 font-mono">{pct(yRow.recall)}</td>
                        <td className="px-4 py-2.5 font-mono font-bold text-[#173D35] dark:text-[#2DD4BF]">
                          {pct(yRow.mAP50)}
                        </td>
                        <td className="px-4 py-2.5 font-mono">{pct(rRow.precision)}</td>
                        <td className="px-4 py-2.5 font-mono">{pct(rRow.recall)}</td>
                        <td className="px-4 py-2.5 font-mono font-semibold text-[#202A27] dark:text-[#F5F7F6]">
                          {pct(rRow.mAP50)}
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Metric Glossary + Honest Strengths & Limitations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
        <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl p-4 sm:p-6 shadow-soft space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#202A27] dark:text-[#F5F7F6]">
            <BookOpen className="w-4 h-4 text-[#173D35] dark:text-[#2DD4BF]" />
            <span>Understanding Object Detection Evaluation Metrics</span>
          </div>
          <div className="space-y-2.5 text-xs text-[#78827D] leading-relaxed">
            <div>
              <strong className="text-[#202A27] dark:text-[#F5F7F6]">Precision:</strong> Fraction of predicted bounding boxes that are true objects (high precision means fewer false alarms).
            </div>
            <div>
              <strong className="text-[#202A27] dark:text-[#F5F7F6]">Recall:</strong> Fraction of ground-truth workers and PPE items successfully found (high recall means fewer missed hazards).
            </div>
            <div>
              <strong className="text-[#202A27] dark:text-[#F5F7F6]">mAP@50:</strong> Mean Average Precision computed across all classes at an Intersection-over-Union (IoU) overlap threshold of 0.50.
            </div>
            <div>
              <strong className="text-[#202A27] dark:text-[#F5F7F6]">mAP@50–95:</strong> Strict localization metric averaging AP over IoU thresholds from 0.50 to 0.95 (step 0.05).
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl p-4 sm:p-6 shadow-soft space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#202A27] dark:text-[#F5F7F6]">
            <Info className="w-4 h-4 text-[#173D35] dark:text-[#2DD4BF]" />
            <span>Model Strengths, Limitations &amp; Experimental Horizon</span>
          </div>
          <div className="space-y-2.5 text-xs text-[#78827D] leading-relaxed">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#173D35] dark:text-[#2DD4BF] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[#202A27] dark:text-[#F5F7F6]">YOLO11s (40 epochs):</strong> Lightweight 9.42M-parameter CNN converging to 75.98% Val mAP@50 and running 5.6&times; faster on CPU (12.03 FPS vs 2.14 FPS) with a smaller memory footprint.
              </span>
            </div>
            <div className="flex items-start gap-2">
              <Clock className="w-3.5 h-3.5 text-[#E6A23C] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[#202A27] dark:text-[#F5F7F6]">RT-DETR-L v2 (5 + 8 epochs):</strong> Fine-tuning lifted raw Val mAP@50 from 11.73% to 48.20% and Val mAP@50 with NMS from 37.93% to 55.37% (+17.45 pts), reaching strong scores on `vest` (88.7%), `goggles` (85.8%), `helmet` (75.0%), and `person` (67.8%), though tiny/rare classes (`no_goggle` 13.6%, `forklift` 21.7%) remain constrained by limited training labels.
              </span>
            </div>
            <div className="flex items-start gap-2">
              <HardDrive className="w-3.5 h-3.5 text-[#78827D] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[#202A27] dark:text-[#F5F7F6]">Memory Profile:</strong> RT-DETR-L adds +486.8 MB runtime overhead vs +242.9 MB for YOLO11s, requiring &ge;1 GB RAM container hosting when serving both models live.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

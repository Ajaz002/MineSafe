import React, { useState, useRef, useEffect } from 'react';
import {
  UploadCloud,
  Scan,
  AlertTriangle,
  RefreshCw,
  FileImage,
} from 'lucide-react';
import { detectImageAPI, fetchSettingsAPI } from '../api/client';
import { DEMO_PRESET_IMAGES } from '../data/mockData';
import DetectionResultDashboard from './DetectionResultDashboard';
import ModelSelector from './ModelSelector';

export default function ImageDetectionView({
  onNavigateHistory,
  selectedModel = 'yolo11s',
  setSelectedModel,
  availableModels = [],
}) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [annotatedResult, setAnnotatedResult] = useState(null);
  const [isInferencing, setIsInferencing] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  // Detection controls
  const [confThreshold, setConfThreshold] = useState(0.35);
  const [iouThreshold, setIouThreshold] = useState(0.45);

  // Demo presets state
  const [activeDemoPreset, setActiveDemoPreset] = useState(null);

  const fileInputRef = useRef(null);

  useEffect(() => {
    fetchSettingsAPI().then((s) => {
      if (s) {
        if (typeof s.confidence_threshold === 'number') setConfThreshold(s.confidence_threshold);
        if (typeof s.iou_threshold === 'number') setIouThreshold(s.iou_threshold);
      }
    });
  }, []);

  // Handle custom file selection
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setAnnotatedResult(null);
    setErrorMsg(null);
    setActiveDemoPreset(null);
  };

  // Load demo preset into real file preview (1 click) and optionally analyze
  const handleSelectDemoPreset = async (preset) => {
    setSelectedFile(null);
    setPreviewUrl(preset.url);
    setActiveDemoPreset(preset);
    setAnnotatedResult(null);
    setErrorMsg(null);
  };

  // Run real inference on selected preset image via backend
  const analyzePresetThroughModel = async (preset) => {
    setIsInferencing(true);
    setErrorMsg(null);
    try {
      const res = await fetch(preset.url);
      if (!res.ok) throw new Error(`Could not load demo image (${res.status}).`);
      const blob = await res.blob();
      const file = new File([blob], `${preset.id}.jpg`, { type: blob.type || 'image/jpeg' });
      const result = await detectImageAPI(file, 'Site Inspection', confThreshold, iouThreshold, selectedModel);
      setAnnotatedResult(result);
    } catch (err) {
      console.error('Preset inference error:', err);
      setErrorMsg(err.message || 'Backend inference call failed.');
    } finally {
      setIsInferencing(false);
    }
  };

  // Run real inference via backend
  const runDetection = async () => {
    if (!selectedFile && !activeDemoPreset) {
      setErrorMsg('Please upload an image or pick a demo scenario first.');
      return;
    }

    if (!selectedFile && activeDemoPreset) {
      return analyzePresetThroughModel(activeDemoPreset);
    }

    setIsInferencing(true);
    setErrorMsg(null);

    try {
      const result = await detectImageAPI(selectedFile, 'Site Inspection', confThreshold, iouThreshold, selectedModel);
      setAnnotatedResult(result);
    } catch (err) {
      console.error('Inference Error:', err);
      setErrorMsg(err.message || 'Backend inference call failed. Ensure the MineSafe backend server is online.');
    } finally {
      setIsInferencing(false);
    }
  };

  if (annotatedResult) {
    return (
      <DetectionResultDashboard
        result={annotatedResult}
        onReset={() => {
          setAnnotatedResult(null);
          setSelectedFile(null);
          setPreviewUrl(null);
          setActiveDemoPreset(null);
        }}
        onViewHistory={onNavigateHistory}
      />
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6 max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 animate-fade-in">
      {/* Header */}
      <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl p-4 sm:p-6 shadow-soft flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#173D35]/10 dark:bg-[#2DD4BF]/10 text-[#173D35] dark:text-[#2DD4BF] text-[11px] font-bold tracking-wide uppercase mb-2">
            <Scan className="w-3.5 h-3.5 shrink-0" />
            {selectedModel === 'rtdetr' ? 'RT-DETR-L Inference Workspace' : 'YOLO11s Inference Workspace'}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#202A27] dark:text-[#F5F7F6]">
            PPE Image Inspection Studio
          </h1>
          <p className="text-xs text-[#78827D] mt-1">
            Upload site photography or choose a verified demo scene to run live neural PPE detection and compliance auditing.
          </p>
        </div>

        {/* Action Controls */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 shrink-0">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="image/jpeg,image/png,image/webp,image/avif"
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 sm:py-2 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] text-[#202A27] dark:text-[#F5F7F6] hover:bg-[#EAEFEA] dark:hover:bg-[#1E2925] text-xs font-semibold shadow-soft transition-all"
          >
            <UploadCloud className="w-4 h-4 text-[#78827D] shrink-0" />
            <span>Select Image</span>
          </button>

          <button
            onClick={runDetection}
            disabled={(!selectedFile && !activeDemoPreset) || isInferencing}
            className={`flex items-center justify-center gap-2 px-3.5 sm:px-5 py-2.5 sm:py-2 rounded-xl font-bold text-xs shadow-soft transition-all ${
              (!selectedFile && !activeDemoPreset) || isInferencing
                ? 'bg-[#E2E8E5] dark:bg-[#24302B] text-[#78827D] cursor-not-allowed'
                : 'bg-[#173D35] hover:bg-[#1F4E44] dark:bg-[#2DD4BF] dark:hover:bg-[#26B8A5] text-white dark:text-[#111715] active:scale-95'
            }`}
          >
            {isInferencing ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                <span>Analyzing...</span>
              </>
            ) : (
              <>
                <Scan className="w-4 h-4 shrink-0" />
                <span className="truncate">Run {selectedModel === 'rtdetr' ? 'RT-DETR-L' : 'YOLO11s'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Error Message Alert */}
      {errorMsg && (
        <div className="p-4 rounded-xl bg-[#D9534F]/10 border border-[#D9534F]/30 text-[#D9534F] text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-medium min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="break-words">{errorMsg}</span>
          </div>
          <button
            onClick={() => setErrorMsg(null)}
            className="text-xs font-bold hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Workspace Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6">
        {/* Upload Viewport & Image Canvas (2 Columns) */}
        <div className="lg:col-span-2 space-y-4 min-w-0">
          <div className="relative bg-[#202A27] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl overflow-hidden aspect-4/3 sm:aspect-video flex items-center justify-center shadow-card">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={activeDemoPreset ? activeDemoPreset.title : 'Selected Scene Preview'}
                className="w-full h-full object-contain"
              />
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="text-center p-6 sm:p-8 cursor-pointer group"
              >
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-3 sm:mb-4 group-hover:scale-105 transition-transform">
                  <FileImage className="w-7 h-7 sm:w-8 sm:h-8 text-white/40" />
                </div>
                <h3 className="text-sm sm:text-base font-semibold text-white mb-1">No Image Loaded</h3>
                <p className="text-xs text-white/55 max-w-sm mx-auto mb-4">
                  Upload a JPG, PNG, WEBP or AVIF image, or click any curated demo scenario.
                </p>
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white">
                  Browse Local Files
                </span>
              </div>
            )}

            {/* Active Preset Badge */}
            {activeDemoPreset && !isInferencing && (
              <div className="absolute top-3 left-3 max-w-[85%] bg-black/70 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/15 text-white text-[11px] truncate">
                <span className="font-semibold text-[#B8D8C5]">{activeDemoPreset.category}:</span>{' '}
                {activeDemoPreset.title}
              </div>
            )}

            {/* In-Progress Overlay */}
            {isInferencing && (
              <div className="absolute inset-0 bg-black/65 backdrop-blur-xs flex flex-col items-center justify-center gap-3 p-4 text-center">
                <RefreshCw className="w-8 h-8 text-[#B8D8C5] animate-spin" />
                <span className="text-white text-xs font-mono font-semibold">
                  Executing {selectedModel === 'rtdetr' ? 'RT-DETR-L Transformer' : 'YOLO11s Neural'} Inference...
                </span>
              </div>
            )}
          </div>

          {/* Model Selection & Inference Thresholds */}
          <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 rounded-xl shadow-soft space-y-3 text-xs">
            <ModelSelector
              selectedModel={selectedModel}
              onChange={setSelectedModel}
              availableModels={availableModels}
              disabled={isInferencing}
            />

            <div className="pt-3 border-t border-[#E2E8E5] dark:border-[#24302B] grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-center justify-between sm:justify-start gap-3">
                <span className="text-[#78827D] font-medium whitespace-nowrap">Confidence:</span>
                <input
                  type="range"
                  min="0.15"
                  max="0.80"
                  step="0.05"
                  value={confThreshold}
                  onChange={(e) => setConfThreshold(parseFloat(e.target.value))}
                  className="flex-1 sm:w-28 accent-[#173D35] dark:accent-[#2DD4BF]"
                />
                <span className="font-mono font-semibold text-[#202A27] dark:text-[#F5F7F6] w-9 text-right">
                  {Math.round(confThreshold * 100)}%
                </span>
              </div>

              <div className="flex items-center justify-between sm:justify-start gap-3">
                <span className="text-[#78827D] font-medium whitespace-nowrap">NMS IoU:</span>
                <input
                  type="range"
                  min="0.25"
                  max="0.75"
                  step="0.05"
                  value={iouThreshold}
                  onChange={(e) => setIouThreshold(parseFloat(e.target.value))}
                  className="flex-1 sm:w-28 accent-[#173D35] dark:accent-[#2DD4BF]"
                />
                <span className="font-mono font-semibold text-[#202A27] dark:text-[#F5F7F6] w-9 text-right">
                  {Math.round(iouThreshold * 100)}%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Curated Demo Scenes (1 Column) */}
        <div className="space-y-4 min-w-0">
          <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 sm:p-5 rounded-2xl shadow-soft">
            <div className="flex items-center justify-between mb-1.5">
              <h3 className="text-xs font-bold text-[#78827D] uppercase tracking-wider">
                Sample Construction Scenes [DEMO]
              </h3>
              <span className="text-[10px] font-mono text-[#173D35] dark:text-[#2DD4BF] font-semibold">
                {DEMO_PRESET_IMAGES.length} SCENES
              </span>
            </div>
            <p className="text-xs text-[#78827D] mb-3.5">
              Click a sample to load it into the workspace, then run live inference with either YOLO11s or RT-DETR-L:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5 max-h-[420px] overflow-y-auto pr-0.5">
              {DEMO_PRESET_IMAGES.map((preset) => {
                const isSelected = activeDemoPreset?.id === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectDemoPreset(preset)}
                    className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer flex items-center gap-3 ${
                      isSelected
                        ? 'border-[#173D35] bg-[#B8D8C5]/20 dark:border-[#2DD4BF] dark:bg-[#213B32]'
                        : 'border-[#E2E8E5] dark:border-[#24302B] bg-[#F5F7F6] dark:bg-[#141C19] hover:bg-[#EAEFEA] dark:hover:bg-[#1E2925]'
                    }`}
                  >
                    <img
                      src={preset.url}
                      alt={preset.title}
                      className="w-16 h-12 rounded-lg object-cover shrink-0 border border-[#E2E8E5] dark:border-[#24302B]"
                      loading="lazy"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.2 rounded font-mono truncate ${
                            preset.category.includes('Violation')
                              ? 'bg-[#D9534F]/15 text-[#D9534F]'
                              : preset.category.includes('Full')
                              ? 'bg-[#173D35]/15 text-[#173D35] dark:bg-[#2DD4BF]/15 dark:text-[#2DD4BF]'
                              : 'bg-[#B8D8C5]/40 text-[#173D35] dark:bg-[#213B32] dark:text-[#2DD4BF]'
                          }`}
                        >
                          {preset.category}
                        </span>
                      </div>
                      <div className="font-semibold text-xs text-[#202A27] dark:text-[#F5F7F6] truncate">
                        {preset.title}
                      </div>
                      <div className="text-[11px] text-[#78827D] line-clamp-1 mt-0.5">
                        {preset.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 pt-3 border-t border-[#E2E8E5] dark:border-[#24302B]">
              <button
                onClick={runDetection}
                disabled={(!selectedFile && !activeDemoPreset) || isInferencing}
                className="w-full py-2.5 rounded-xl bg-[#173D35] hover:bg-[#1F4E44] dark:bg-[#2DD4BF] dark:hover:bg-[#26B8A5] text-white dark:text-[#111715] font-bold text-xs shadow-soft transition-all disabled:opacity-50"
              >
                Analyze Selected Scene ({selectedModel === 'rtdetr' ? 'RT-DETR-L' : 'YOLO11s'})
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

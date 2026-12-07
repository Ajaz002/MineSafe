import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  UploadCloud,
  Play,
  Pause,
  RotateCcw,
  ShieldCheck,
  AlertTriangle,
  FileVideo,
  RefreshCw,
  Film,
  Tag,
} from 'lucide-react';
import { detectFrameAPI, detectVideoAPI, warmupModelAPI, fetchSettingsAPI } from '../api/client';
import { DEMO_PRESET_VIDEOS } from '../data/mockData';
import DetectionResultDashboard from './DetectionResultDashboard';
import ModelSelector from './ModelSelector';

export default function VideoDetectionView({
  onNavigateHistory,
  selectedModel = 'yolo11s',
  setSelectedModel,
  availableModels = [],
}) {
  const [videoFile, setVideoFile] = useState(null);
  const [videoUrl, setVideoUrl] = useState(null);
  const [activeDemoId, setActiveDemoId] = useState(null);
  const [isInteractiveScanning, setIsInteractiveScanning] = useState(false);
  const [isWarmingModel, setIsWarmingModel] = useState(false);
  const [isServerProcessing, setIsServerProcessing] = useState(false);
  const [isLoadingDemo, setIsLoadingDemo] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentFrameNum, setCurrentFrameNum] = useState(0);
  const [confThreshold, setConfThreshold] = useState(0.35);
  const [iouThreshold, setIouThreshold] = useState(0.45);
  const [analyzedFramesCount, setAnalyzedFramesCount] = useState(0);
  const [lastInferMs, setLastInferMs] = useState(0);
  const [lastDetections, setLastDetections] = useState([]);
  const [errorMsg, setErrorMsg] = useState(null);

  // Incident timeline bookmarks & detections
  const [incidents, setIncidents] = useState([]);
  const [currentCompliance, setCurrentCompliance] = useState(null);
  const [finalVideoResult, setFinalVideoResult] = useState(null);

  const videoRef = useRef(null);
  const captureCanvasRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const loopTimerRef = useRef(null);
  const isScanningRef = useRef(false);
  const isFrameBusyRef = useRef(false);
  const activeModelRef = useRef(selectedModel);
  const confRef = useRef(confThreshold);
  const iouRef = useRef(iouThreshold);
  const lastSizeRef = useRef({ w: 640, h: 360 });

  useEffect(() => {
    fetchSettingsAPI().then((s) => {
      if (s) {
        if (typeof s.confidence_threshold === 'number') setConfThreshold(s.confidence_threshold);
        if (typeof s.iou_threshold === 'number') setIouThreshold(s.iou_threshold);
      }
    });
  }, []);

  useEffect(() => {
    confRef.current = confThreshold;
  }, [confThreshold]);

  useEffect(() => {
    iouRef.current = iouThreshold;
  }, [iouThreshold]);

  useEffect(() => {
    const prev = activeModelRef.current;
    activeModelRef.current = selectedModel;
    if (prev !== selectedModel) {
      // Clear stale boxes from previous model and warm up newly selected weights
      if (overlayCanvasRef.current) {
        const ctx = overlayCanvasRef.current.getContext('2d');
        ctx?.clearRect(0, 0, overlayCanvasRef.current.width, overlayCanvasRef.current.height);
      }
      setLastDetections([]);
      warmupModelAPI(selectedModel);
    }
  }, [selectedModel]);

  const formatTime = (secs) => {
    const safe = Number.isFinite(secs) ? Math.max(0, secs) : 0;
    const mins = Math.floor(safe / 60);
    const rem = Math.floor(safe % 60);
    return `${mins.toString().padStart(2, '0')}:${rem.toString().padStart(2, '0')}`;
  };

  const clearOverlay = useCallback(() => {
    const overlay = overlayCanvasRef.current;
    if (overlay) {
      const ctx = overlay.getContext('2d');
      ctx?.clearRect(0, 0, overlay.width, overlay.height);
    }
  }, []);

  const drawDetectionsOverlay = useCallback((detections, srcWidth, srcHeight) => {
    const overlay = overlayCanvasRef.current;
    const video = videoRef.current;
    if (!overlay || !video) return;

    const displayW = video.clientWidth || srcWidth;
    const displayH = video.clientHeight || srcHeight;
    if (displayW <= 0 || displayH <= 0) return;

    overlay.width = displayW;
    overlay.height = displayH;
    const ctx = overlay.getContext('2d');
    ctx.clearRect(0, 0, displayW, displayH);

    if (!detections || detections.length === 0 || !srcWidth || !srcHeight) return;

    // Match object-contain letterboxing over the live playing <video>
    const srcRatio = srcWidth / srcHeight;
    const boxRatio = displayW / displayH;
    let renderW = displayW;
    let renderH = displayH;
    let offsetX = 0;
    let offsetY = 0;

    if (srcRatio > boxRatio) {
      renderH = displayW / srcRatio;
      offsetY = (displayH - renderH) / 2;
    } else {
      renderW = displayH * srcRatio;
      offsetX = (displayW - renderW) / 2;
    }

    const scaleX = renderW / srcWidth;
    const scaleY = renderH / srcHeight;

    detections.forEach((d) => {
      const isViolation = d.class_name?.startsWith('no_');
      const isMachinery = d.class_name === 'forklift';
      const stroke = isViolation ? '#EF4444' : isMachinery ? '#F59E0B' : '#2DD4BF';

      const x1 = offsetX + d.x1 * scaleX;
      const y1 = offsetY + d.y1 * scaleY;
      const w = (d.x2 - d.x1) * scaleX;
      const h = (d.y2 - d.y1) * scaleY;

      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.strokeRect(x1, y1, w, h);

      const label = `${d.class_name.toUpperCase()} ${Math.round((d.confidence || 0) * 100)}%`;
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
      const textWidth = ctx.measureText(label).width;
      const tagH = 18;
      const tagY = y1 > tagH ? y1 - tagH : y1;

      ctx.fillStyle = stroke;
      ctx.fillRect(x1, tagY, textWidth + 10, tagH);
      ctx.fillStyle = isViolation ? '#FFFFFF' : '#111715';
      ctx.fillText(label, x1 + 5, tagY + 13);
    });
  }, []);

  const resetVideoState = useCallback(() => {
    setIsInteractiveScanning(false);
    isScanningRef.current = false;
    isFrameBusyRef.current = false;
    if (loopTimerRef.current) clearTimeout(loopTimerRef.current);
    setProgress(0);
    setCurrentTime(0);
    setCurrentFrameNum(0);
    setIncidents([]);
    setLastDetections([]);
    setCurrentCompliance(null);
    setAnalyzedFramesCount(0);
    setLastInferMs(0);
    setFinalVideoResult(null);
    setErrorMsg(null);
    clearOverlay();
  }, [clearOverlay]);

  // Handle Local File Upload
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (videoUrl && videoUrl.startsWith('blob:')) {
      URL.revokeObjectURL(videoUrl);
    }

    setVideoFile(file);
    setVideoUrl(URL.createObjectURL(file));
    setActiveDemoId(null);
    resetVideoState();
  };

  // Load a curated demo video from local public assets (1 click)
  const handleLoadDemoVideo = async (demo) => {
    setIsLoadingDemo(true);
    resetVideoState();
    try {
      const res = await fetch(demo.url);
      if (!res.ok) throw new Error(`Failed to fetch demo clip (${res.status})`);
      const blob = await res.blob();
      const file = new File([blob], `${demo.id}.mp4`, { type: blob.type || 'video/mp4' });
      if (videoUrl && videoUrl.startsWith('blob:')) {
        URL.revokeObjectURL(videoUrl);
      }
      setVideoFile(file);
      setVideoUrl(demo.url);
      setActiveDemoId(demo.id);
    } catch (err) {
      console.error('Failed to load demo video:', err);
      setErrorMsg(err.message || 'Failed to load demo video.');
    } finally {
      setIsLoadingDemo(false);
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration || 0);
    }
  };

  // 1. Full Server-Side Batch Processing
  const handleServerBatchProcessing = async () => {
    if (!videoFile) return;
    setIsInteractiveScanning(false);
    isScanningRef.current = false;
    if (loopTimerRef.current) clearTimeout(loopTimerRef.current);
    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }

    setIsServerProcessing(true);
    setErrorMsg(null);

    const clipDuration = duration || 6;
    const adaptiveStride = clipDuration <= 8 ? 5 : clipDuration <= 20 ? 10 : 15;

    try {
      const report = await detectVideoAPI(
        videoFile,
        'Site Inspection',
        confThreshold,
        iouThreshold,
        adaptiveStride,
        selectedModel
      );
      setFinalVideoResult(report);
    } catch (err) {
      console.error('Server Video Processing Error:', err);
      setErrorMsg(err.message || 'Failed to process video on server.');
    } finally {
      setIsServerProcessing(false);
    }
  };

  // 2. Non-overlapping sequential Interactive Frame Scanner with live <canvas> overlay
  const captureAndDetectOnce = useCallback(async () => {
    if (!isScanningRef.current) return;

    const video = videoRef.current;
    const capCanvas = captureCanvasRef.current;
    if (!video || !capCanvas) return;

    if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0 && !isFrameBusyRef.current) {
      const targetW = Math.min(640, video.videoWidth);
      const targetH = Math.max(180, Math.round(targetW * (video.videoHeight / video.videoWidth)));
      capCanvas.width = targetW;
      capCanvas.height = targetH;
      lastSizeRef.current = { w: targetW, h: targetH };

      const ctx = capCanvas.getContext('2d');
      ctx.drawImage(video, 0, 0, targetW, targetH);
      const base64Data = capCanvas.toDataURL('image/jpeg', 0.72);
      const timePos = video.currentTime;
      const estimatedFrame = Math.max(1, Math.round(timePos * 24));
      setCurrentFrameNum(estimatedFrame);

      const modelForPass = activeModelRef.current;
      isFrameBusyRef.current = true;
      try {
        // annotate=false avoids backend JPEG re-encode; frontend draws crisp canvas overlay boxes
        const res = await detectFrameAPI(base64Data, confRef.current, modelForPass, false, iouRef.current);
        if (res && isScanningRef.current) {
          const dets = res.detections || [];
          setLastDetections(dets);
          setCurrentCompliance(res.compliance || null);
          setLastInferMs(res.inference_time_ms || 0);
          setAnalyzedFramesCount((prev) => prev + 1);
          drawDetectionsOverlay(dets, res.frame_width || targetW, res.frame_height || targetH);

          if (res.compliance && res.compliance.is_site_compliant === false) {
            setIncidents((prev) => {
              const hasRecent = prev.some((inc) => Math.abs(inc.seconds - timePos) < 1.8);
              if (hasRecent) return prev;
              const violationItems = [];
              (res.compliance.workers || []).forEach((w) => {
                if (w.violations?.length) violationItems.push(...w.violations);
                if (w.missing_ppe?.length) violationItems.push(...w.missing_ppe.map((m) => `Missing ${m}`));
              });
              return [
                ...prev,
                {
                  frame: estimatedFrame,
                  seconds: timePos,
                  timestamp: formatTime(timePos),
                  violations: violationItems.length > 0 ? violationItems : ['Safety PPE Violation'],
                  rate: res.compliance.compliance_rate,
                },
              ];
            });
          }
        }
      } catch (err) {
        console.warn('Video frame inference error:', err);
        setErrorMsg(err?.message || 'Live frame detection encountered an error.');
      } finally {
        isFrameBusyRef.current = false;
      }
    }
  }, [drawDetectionsOverlay]);

  const toggleInteractivePlayback = async () => {
    const video = videoRef.current;
    if (!video) return;

    if (isInteractiveScanning) {
      video.pause();
      setIsInteractiveScanning(false);
      isScanningRef.current = false;
      if (loopTimerRef.current) clearTimeout(loopTimerRef.current);
      return;
    }

    setErrorMsg(null);
    // Warm up the selected model BEFORE playback starts so short clips don't end during weight loading
    setIsWarmingModel(true);
    await warmupModelAPI(activeModelRef.current);
    setIsWarmingModel(false);

    if (video.ended || (duration > 0 && video.currentTime >= duration - 0.15)) {
      video.currentTime = 0;
    }

    try {
      await video.play();
    } catch (playErr) {
      console.warn('Video play attempt failed:', playErr);
      setErrorMsg('Browser could not play this video codec. Try a standard H.264 MP4 or one of the demo clips.');
      return;
    }

    isScanningRef.current = true;
    setIsInteractiveScanning(true);
  };

  useEffect(() => {
    let cancelled = false;
    async function pumpFrames() {
      if (cancelled || !isInteractiveScanning) return;
      await captureAndDetectOnce();
      if (!cancelled && isScanningRef.current) {
        const delayMs = activeModelRef.current === 'rtdetr' ? 100 : 80;
        loopTimerRef.current = setTimeout(pumpFrames, delayMs);
      }
    }

    if (isInteractiveScanning) {
      isScanningRef.current = true;
      loopTimerRef.current = setTimeout(pumpFrames, 40);
    }
    return () => {
      cancelled = true;
      if (loopTimerRef.current) clearTimeout(loopTimerRef.current);
    };
  }, [isInteractiveScanning, captureAndDetectOnce]);

  useEffect(() => {
    return () => {
      isScanningRef.current = false;
      if (loopTimerRef.current) clearTimeout(loopTimerRef.current);
    };
  }, []);

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime);
      setProgress((videoRef.current.currentTime / (duration || 1)) * 100);
    }
  };

  const handleSeek = (e) => {
    const newProgress = parseFloat(e.target.value);
    const newTime = (newProgress / 100) * (duration || 1);
    if (videoRef.current) {
      videoRef.current.currentTime = newTime;
      setCurrentTime(newTime);
      setProgress(newProgress);
    }
  };

  // Group current frame detections by class for crisp live badge display
  const liveClassCounts = lastDetections.reduce((acc, d) => {
    acc[d.class_name] = (acc[d.class_name] || 0) + 1;
    return acc;
  }, {});

  if (finalVideoResult) {
    return (
      <DetectionResultDashboard
        result={finalVideoResult}
        onReset={() => {
          setFinalVideoResult(null);
          setVideoFile(null);
          setVideoUrl(null);
          setActiveDemoId(null);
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
            <Film className="w-3.5 h-3.5 shrink-0" />
            {selectedModel === 'rtdetr' ? 'RT-DETR-L Video Audit' : 'YOLO11s Video Audit'}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#202A27] dark:text-[#F5F7F6]">
            Recorded Video Safety Audit
          </h1>
          <p className="text-xs text-[#78827D] mt-1">
            Upload industrial clips or select a verified demo video to run real-time overlay scanning or full H.264 server audit with either model.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="video/mp4,video/webm,video/ogg,video/quicktime"
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] text-[#202A27] dark:text-[#F5F7F6] text-xs font-semibold hover:bg-[#EAEFEA] dark:hover:bg-[#1E2925] shadow-soft transition-all"
          >
            <UploadCloud className="w-4 h-4 text-[#78827D] shrink-0" />
            <span>Select Video</span>
          </button>

          {videoFile && (
            <button
              onClick={handleServerBatchProcessing}
              disabled={isServerProcessing || isWarmingModel}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 rounded-xl bg-[#173D35] hover:bg-[#1F4E44] dark:bg-[#2DD4BF] dark:hover:bg-[#26B8A5] text-white dark:text-[#111715] text-xs font-bold shadow-soft transition-all disabled:opacity-50"
            >
              {isServerProcessing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  <Film className="w-4 h-4 shrink-0" />
                  <span>Full Audit ({selectedModel === 'rtdetr' ? 'RT-DETR-L' : 'YOLO11s'})</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Error Banner */}
      {errorMsg && (
        <div className="p-4 rounded-xl bg-[#D9534F]/10 border border-[#D9534F]/30 text-[#D9534F] text-xs flex items-center justify-between gap-3">
          <span className="break-words">{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} className="font-bold underline shrink-0">
            Dismiss
          </button>
        </div>
      )}

      {/* Main Workspace Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6">
        {/* Video Viewport & Playback (2 Columns) */}
        <div className="lg:col-span-2 space-y-4 min-w-0">
          <div className="relative bg-[#202A27] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl overflow-hidden aspect-4/3 sm:aspect-video flex items-center justify-center shadow-card">
            {videoUrl ? (
              <>
                <video
                  ref={videoRef}
                  src={videoUrl}
                  playsInline
                  muted
                  loop={isInteractiveScanning}
                  onLoadedMetadata={handleLoadedMetadata}
                  onTimeUpdate={handleTimeUpdate}
                  onError={() =>
                    setErrorMsg('Browser could not decode this video file. Ensure H.264 MP4 or WebM format.')
                  }
                  onEnded={() => {
                    if (!isInteractiveScanning) {
                      isScanningRef.current = false;
                    }
                  }}
                  className="w-full h-full object-contain block"
                />

                {/* Smooth Live Canvas Bounding-Box Overlay over playing video */}
                <canvas
                  ref={overlayCanvasRef}
                  className="pointer-events-none absolute inset-0 w-full h-full block"
                />
              </>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="text-center p-6 sm:p-8 cursor-pointer group"
              >
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-3 sm:mb-4 group-hover:scale-105 transition-transform">
                  <FileVideo className="w-7 h-7 sm:w-8 sm:h-8 text-white/40" />
                </div>
                <h3 className="text-sm sm:text-base font-semibold text-white mb-1">No Video Selected</h3>
                <p className="text-xs text-white/55 max-w-sm mx-auto mb-4">
                  Upload an MP4 or WebM video, or select one of the verified construction demo clips.
                </p>
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white">
                  Browse Local Files
                </span>
              </div>
            )}

            <canvas ref={captureCanvasRef} className="hidden" />

            {/* In-Video Telemetry HUD */}
            {videoUrl && (
              <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
                <div className="flex items-center gap-2 bg-black/75 backdrop-blur-md px-2.5 sm:px-3 py-1 rounded-lg border border-white/10 text-white text-[11px] font-mono">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isInteractiveScanning ? 'bg-[#2DD4BF] animate-pulse' : 'bg-[#78827D]'
                    }`}
                  />
                  <span>
                    {isWarmingModel
                      ? 'LOADING MODEL'
                      : isInteractiveScanning
                      ? `LIVE SCAN • ${selectedModel === 'rtdetr' ? 'RT-DETR-L' : 'YOLO11s'}`
                      : 'READY'}
                  </span>
                  <span className="text-white/40">|</span>
                  <span>
                    {formatTime(currentTime)} / {formatTime(duration)}
                  </span>
                </div>

                {lastInferMs > 0 && (
                  <div className="bg-black/75 backdrop-blur-md px-2.5 py-1 rounded-lg border border-white/10 text-white text-[11px] font-mono">
                    {lastInferMs} ms/f &bull; {lastDetections.length} boxes
                  </div>
                )}
              </div>
            )}

            {/* Processing / Model Warmup Overlay */}
            {(isServerProcessing || isLoadingDemo || isWarmingModel) && (
              <div className="absolute inset-0 bg-black/70 backdrop-blur-xs flex flex-col items-center justify-center gap-3 p-4 text-center">
                <RefreshCw className="w-8 h-8 text-[#B8D8C5] animate-spin" />
                <span className="text-white text-xs font-mono font-semibold">
                  {isLoadingDemo
                    ? 'Loading curated demo video...'
                    : isWarmingModel
                    ? `Initializing ${selectedModel === 'rtdetr' ? 'RT-DETR-L' : 'YOLO11s'} weights...`
                    : `Running ${selectedModel === 'rtdetr' ? 'RT-DETR-L' : 'YOLO11s'} Batch H.264 Video Audit...`}
                </span>
                {isServerProcessing && (
                  <span className="text-white/70 text-[11px]">
                    Processing video frames, annotating boxes, and encoding browser-ready H.264 audit evidence.
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Model Selection Bar */}
          <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 rounded-xl shadow-soft">
            <ModelSelector
              selectedModel={selectedModel}
              onChange={setSelectedModel}
              availableModels={availableModels}
              disabled={isServerProcessing || isWarmingModel}
            />
          </div>

          {/* Interactive Playback Scrubber */}
          {videoUrl && (
            <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 rounded-xl shadow-soft space-y-3">
              <div className="relative">
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="0.1"
                  value={progress}
                  onChange={handleSeek}
                  className="w-full accent-[#173D35] dark:accent-[#2DD4BF] h-2 bg-[#E2E8E5] dark:bg-[#24302B] rounded-lg cursor-pointer"
                />

                {incidents.map((inc, i) => {
                  const pct = duration > 0 ? (inc.seconds / duration) * 100 : 0;
                  return (
                    <div
                      key={i}
                      style={{ left: `${pct}%` }}
                      className="absolute -top-1 w-2 h-4 bg-[#D9534F] rounded-sm transform -translate-x-1/2 cursor-pointer shadow-sm"
                      title={`Violation at ${inc.timestamp}`}
                      onClick={() => {
                        if (videoRef.current) videoRef.current.currentTime = inc.seconds;
                      }}
                    />
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={toggleInteractivePlayback}
                    disabled={isWarmingModel || isServerProcessing}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#173D35] hover:bg-[#1F4E44] dark:bg-[#2DD4BF] dark:hover:bg-[#26B8A5] text-white dark:text-[#111715] font-semibold disabled:opacity-50"
                  >
                    {isInteractiveScanning ? (
                      <Pause className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current" />
                    )}
                    <span>{isInteractiveScanning ? 'Pause Scan' : 'Play Live Scan'}</span>
                  </button>

                  <button
                    onClick={() => {
                      if (videoRef.current) {
                        videoRef.current.currentTime = 0;
                        setIncidents([]);
                        setAnalyzedFramesCount(0);
                        setLastDetections([]);
                        setCurrentCompliance(null);
                        clearOverlay();
                      }
                    }}
                    className="p-2 rounded-lg bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] text-[#78827D]"
                    title="Restart Video"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>

                  <span className="font-mono text-[#78827D]">
                    Frame #{currentFrameNum}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-[#78827D]">Confidence:</span>
                  <input
                    type="range"
                    min="0.20"
                    max="0.80"
                    step="0.05"
                    value={confThreshold}
                    onChange={(e) => setConfThreshold(parseFloat(e.target.value))}
                    className="flex-1 sm:w-24 accent-[#173D35] dark:accent-[#2DD4BF]"
                  />
                  <span className="font-mono font-semibold text-[#202A27] dark:text-[#F5F7F6]">
                    {Math.round(confThreshold * 100)}%
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Telemetry, Live Tags, Demo Video Gallery & Incident Timeline (1 Column) */}
        <div className="space-y-4 min-w-0">
          <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 sm:p-5 rounded-2xl shadow-soft space-y-3">
            <h3 className="text-xs font-bold text-[#78827D] uppercase tracking-wider">
              Live Video Telemetry
            </h3>

            <div className="grid grid-cols-3 lg:grid-cols-1 gap-2.5 text-xs">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between p-2.5 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
                <span className="text-[#78827D] text-[11px]">Sampled Frames</span>
                <span className="font-mono font-bold text-[#202A27] dark:text-[#F5F7F6]">
                  {analyzedFramesCount}
                </span>
              </div>

              <div className="flex flex-col lg:flex-row lg:items-center justify-between p-2.5 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
                <span className="text-[#78827D] text-[11px]">Flagged Violations</span>
                <span
                  className={`font-mono font-bold ${
                    incidents.length > 0 ? 'text-[#D9534F]' : 'text-[#173D35] dark:text-[#2DD4BF]'
                  }`}
                >
                  {incidents.length}
                </span>
              </div>

              <div className="flex flex-col lg:flex-row lg:items-center justify-between p-2.5 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
                <span className="text-[#78827D] text-[11px]">Active Workers</span>
                <span className="font-mono font-bold text-[#202A27] dark:text-[#F5F7F6]">
                  {currentCompliance?.total_workers ?? 0}
                </span>
              </div>
            </div>

            {Object.keys(liveClassCounts).length > 0 && (
              <div className="pt-2 border-t border-[#E2E8E5] dark:border-[#24302B]">
                <div className="text-[10px] font-bold text-[#78827D] uppercase tracking-wider mb-1.5 flex items-center gap-1">
                  <Tag className="w-3 h-3" />
                  <span>Live Frame Tags</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(liveClassCounts).map(([cname, cnt]) => {
                    const isViol = cname.startsWith('no_');
                    return (
                      <span
                        key={cname}
                        className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md ${
                          isViol
                            ? 'bg-[#D9534F]/15 text-[#D9534F]'
                            : 'bg-[#173D35]/10 text-[#173D35] dark:bg-[#2DD4BF]/15 dark:text-[#2DD4BF]'
                        }`}
                      >
                        {cname.toUpperCase()} &times;{cnt}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Demo Video Gallery Card */}
          <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 sm:p-5 rounded-2xl shadow-soft">
            <div className="flex items-center justify-between mb-1.5">
              <h3 className="text-xs font-bold text-[#78827D] uppercase tracking-wider">
                Demo Video Clips [DEMO]
              </h3>
              <span className="text-[10px] font-mono text-[#173D35] dark:text-[#2DD4BF] font-semibold">
                {DEMO_PRESET_VIDEOS.length} CLIPS
              </span>
            </div>
            <p className="text-xs text-[#78827D] mb-3">
              Distinct construction scenarios optimized in H.264 &amp; verified across both YOLO11s and RT-DETR-L:
            </p>
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-0.5">
              {DEMO_PRESET_VIDEOS.map((demo) => {
                const isSelected = activeDemoId === demo.id;
                return (
                  <button
                    key={demo.id}
                    type="button"
                    disabled={isServerProcessing || isLoadingDemo}
                    onClick={() => handleLoadDemoVideo(demo)}
                    className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer flex items-center gap-3 ${
                      isSelected
                        ? 'border-[#173D35] bg-[#B8D8C5]/20 dark:border-[#2DD4BF] dark:bg-[#213B32]'
                        : 'border-[#E2E8E5] dark:border-[#24302B] bg-[#F5F7F6] dark:bg-[#141C19] hover:bg-[#EAEFEA] dark:hover:bg-[#1E2925]'
                    }`}
                  >
                    <img
                      src={demo.thumbnail || '/samples/thumb_multi_crew_trackwork.jpg'}
                      alt={demo.title}
                      className="w-16 h-12 rounded-lg object-cover shrink-0 border border-[#E2E8E5] dark:border-[#24302B]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded font-mono bg-[#B8D8C5]/40 text-[#173D35] dark:bg-[#213B32] dark:text-[#2DD4BF]">
                          {demo.category || 'Demo'}
                        </span>
                        <span className="text-[10px] font-mono text-[#78827D]">
                          {demo.duration} &bull; {demo.resolution}
                        </span>
                      </div>
                      <div className="font-semibold text-xs text-[#202A27] dark:text-[#F5F7F6] truncate">
                        {demo.title}
                      </div>
                      <div className="text-[11px] text-[#78827D] line-clamp-1 mt-0.5">
                        {demo.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Timeline Incident Log */}
          <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 sm:p-5 rounded-2xl shadow-soft">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold text-[#78827D] uppercase tracking-wider">
                Hazard Timeline Bookmarks
              </h3>
              <span className="text-[10px] text-[#78827D] font-mono">{incidents.length} logged</span>
            </div>

            {incidents.length > 0 ? (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {incidents.map((inc, i) => (
                  <div
                    key={i}
                    onClick={() => {
                      if (videoRef.current) videoRef.current.currentTime = inc.seconds;
                    }}
                    className="p-2.5 rounded-xl border border-[#E2E8E5] dark:border-[#24302B] bg-[#F5F7F6] dark:bg-[#141C19] hover:bg-[#EAEFEA] dark:hover:bg-[#1E2925] cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono text-xs font-bold text-[#D9534F] flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        {inc.timestamp} (Frame #{inc.frame})
                      </span>
                    </div>
                    <div className="text-[11px] text-[#78827D]">
                      {inc.violations.join(', ')}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-5 text-xs text-[#78827D]">
                <ShieldCheck className="w-7 h-7 mx-auto mb-2 opacity-40 text-[#173D35] dark:text-[#2DD4BF]" />
                <p>No safety violations flagged on the timeline yet.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

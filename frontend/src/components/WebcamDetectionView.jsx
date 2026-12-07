import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Camera,
  CameraOff,
  Play,
  Square,
  ShieldCheck,
  AlertTriangle,
  Volume2,
  VolumeX,
  Activity,
  FileCheck,
  SwitchCamera,
  RefreshCw,
} from 'lucide-react';
import { detectFrameAPI, saveWebcamSessionAPI, warmupModelAPI, fetchSettingsAPI } from '../api/client';
import DetectionResultDashboard from './DetectionResultDashboard';
import ModelSelector from './ModelSelector';

export default function WebcamDetectionView({
  onNavigateHistory,
  selectedModel = 'yolo11s',
  setSelectedModel,
  availableModels = [],
}) {
  // Explicit camera lifecycle: 'idle' | 'starting' | 'active' | 'stopped' | 'error'
  const [cameraStatus, setCameraStatus] = useState('idle');
  const [cameraError, setCameraError] = useState(null);
  const [facingMode, setFacingMode] = useState('user'); // 'user' | 'environment'
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);

  const [fps, setFps] = useState(0);
  const [inferenceLatency, setInferenceLatency] = useState(0);
  const [confThreshold, setConfThreshold] = useState(0.35);
  const [iouThreshold, setIouThreshold] = useState(0.45);
  const [soundAlerts, setSoundAlerts] = useState(true);
  const [lastCompliance, setLastCompliance] = useState(null);
  const [lastDetections, setLastDetections] = useState([]);
  const [lastSnapshotBase64, setLastSnapshotBase64] = useState(null);
  const [isSwitchingModel, setIsSwitchingModel] = useState(false);
  const [isSavingSession, setIsSavingSession] = useState(false);

  // Session tracking statistics
  const [sessionStartTime, setSessionStartTime] = useState(null);
  const [sessionFramesCount, setSessionFramesCount] = useState(0);
  const [sessionPeakWorkers, setSessionPeakWorkers] = useState(0);
  const [sessionViolationCount, setSessionViolationCount] = useState(0);
  const [finalSessionReport, setFinalSessionReport] = useState(null);

  const videoRef = useRef(null);
  const captureCanvasRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const streamRef = useRef(null);
  const loopTimeoutRef = useRef(null);
  const audioContextRef = useRef(null);

  const isActiveRef = useRef(false);
  const isFrameBusyRef = useRef(false);
  const activeModelRef = useRef(selectedModel);
  const confRef = useRef(confThreshold);
  const iouRef = useRef(iouThreshold);
  const lastModelLoadedRef = useRef(selectedModel);
  const lastSnapshotRef = useRef(null);

  useEffect(() => {
    fetchSettingsAPI().then((s) => {
      if (s) {
        if (typeof s.confidence_threshold === 'number') setConfThreshold(s.confidence_threshold);
        if (typeof s.iou_threshold === 'number') setIouThreshold(s.iou_threshold);
        if (typeof s.audio_alarm === 'boolean') setSoundAlerts(s.audio_alarm);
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
      if (isActiveRef.current) {
        setIsSwitchingModel(true);
      }
      warmupModelAPI(selectedModel);
    }
  }, [selectedModel]);

  // Check if device exposes multiple cameras (front + rear)
  useEffect(() => {
    if (navigator.mediaDevices?.enumerateDevices) {
      navigator.mediaDevices
        .enumerateDevices()
        .then((devices) => {
          const videoInputs = devices.filter((d) => d.kind === 'videoinput');
          setHasMultipleCameras(videoInputs.length > 1);
        })
        .catch(() => {});
    }
  }, []);

  const triggerAudioWarning = useCallback(() => {
    if (!soundAlerts) return;
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === 'suspended') ctx.resume();

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(680, ctx.currentTime);
      gain.gain.setValueAtTime(0.07, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.22);
    } catch {}
  }, [soundAlerts]);

  // Draw crisp responsive bounding boxes on transparent overlay over the smooth 30 FPS <video>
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

    // Account for object-contain lettering inside the video box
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

  const releaseMediaTracks = useCallback(() => {
    isActiveRef.current = false;
    isFrameBusyRef.current = false;
    if (loopTimeoutRef.current) {
      clearTimeout(loopTimeoutRef.current);
      loopTimeoutRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
    if (overlayCanvasRef.current) {
      const ctx = overlayCanvasRef.current.getContext('2d');
      ctx?.clearRect(0, 0, overlayCanvasRef.current.width, overlayCanvasRef.current.height);
    }
    setFps(0);
    setIsSwitchingModel(false);
  }, []);

  // Sequential non-overlapping inference loop (automatically adapts to YOLO11s or slower RT-DETR-L)
  const scheduleNextFrame = useCallback(() => {
    if (!isActiveRef.current) return;

    const runOne = async () => {
      if (!isActiveRef.current) return;
      const video = videoRef.current;
      const canvas = captureCanvasRef.current;

      if (
        video &&
        canvas &&
        video.readyState >= 2 &&
        video.videoWidth > 0 &&
        video.videoHeight > 0 &&
        !isFrameBusyRef.current
      ) {
        const capW = Math.min(640, video.videoWidth);
        const capH = Math.max(180, Math.round(capW * (video.videoHeight / video.videoWidth)));
        canvas.width = capW;
        canvas.height = capH;

        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, capW, capH);
        const base64Data = canvas.toDataURL('image/jpeg', 0.72);

        const requestedModel = activeModelRef.current;
        isFrameBusyRef.current = true;
        try {
          const result = await detectFrameAPI(base64Data, confRef.current, requestedModel, false, iouRef.current);
          if (result && isActiveRef.current) {
            if (requestedModel === lastModelLoadedRef.current || requestedModel === activeModelRef.current) {
              setIsSwitchingModel(false);
              lastModelLoadedRef.current = result.model_key || requestedModel;
            }
            const dets = result.detections || [];
            setLastDetections(dets);
            // Draw bounding boxes onto snapshot canvas locally for audit history without server JPEG roundtrip
            if (dets.length > 0 || !lastSnapshotRef.current) {
              const sCtx = canvas.getContext('2d');
              dets.forEach((d) => {
                const isViol = d.class_name?.startsWith('no_');
                sCtx.strokeStyle = isViol ? '#EF4444' : d.class_name === 'forklift' ? '#F59E0B' : '#2DD4BF';
                sCtx.lineWidth = 2;
                sCtx.strokeRect(d.x1, d.y1, d.x2 - d.x1, d.y2 - d.y1);
              });
              const snap = canvas.toDataURL('image/jpeg', 0.72);
              lastSnapshotRef.current = snap;
              setLastSnapshotBase64(snap);
            }
            setInferenceLatency(result.inference_time_ms || 0);
            setFps(result.fps || 0);
            setLastCompliance(result.compliance || null);
            drawDetectionsOverlay(dets, capW, capH);

            setSessionFramesCount((prev) => prev + 1);
            if (result.compliance) {
              setSessionPeakWorkers((prev) => Math.max(prev, result.compliance.total_workers || 0));
              if (result.compliance.is_site_compliant === false) {
                setSessionViolationCount((prev) => prev + (result.compliance.total_violations_count || 1));
                triggerAudioWarning();
              }
            }
          }
        } catch (err) {
          console.warn('Live frame detection skipped:', err);
        } finally {
          isFrameBusyRef.current = false;
        }
      }

      if (isActiveRef.current) {
        const cooldown = activeModelRef.current === 'rtdetr' ? 220 : 120;
        loopTimeoutRef.current = setTimeout(runOne, cooldown);
      }
    };

    loopTimeoutRef.current = setTimeout(runOne, 120);
  }, [drawDetectionsOverlay, triggerAudioWarning]);

  const startCamera = async (overrideFacing) => {
    const requestedFacing = overrideFacing || facingMode;
    releaseMediaTracks();
    setCameraError(null);
    setCameraStatus('starting');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraStatus('error');
      setCameraError(
        'Browser camera API is unavailable. On mobile devices, ensure the site is accessed over HTTPS or localhost.'
      );
      return;
    }

    try {
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            facingMode: { ideal: requestedFacing },
          },
          audio: false,
        });
      } catch {
        // Fallback constraint for cameras rejecting strict resolution/facing requests
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      // Refresh device count after permission granted
      try {
        const devs = await navigator.mediaDevices.enumerateDevices();
        setHasMultipleCameras(devs.filter((d) => d.kind === 'videoinput').length > 1);
      } catch {}

      isActiveRef.current = true;
      setCameraStatus('active');
      setSessionStartTime(Date.now());
      setSessionFramesCount(0);
      setSessionPeakWorkers(0);
      setSessionViolationCount(0);
      setLastDetections([]);
      setLastCompliance(null);
      lastSnapshotRef.current = null;
      setLastSnapshotBase64(null);
      scheduleNextFrame();
    } catch (err) {
      console.error('Camera access error:', err);
      releaseMediaTracks();
      setCameraStatus('error');
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setCameraError('Camera permission was denied. Allow camera access in your browser site settings and retry.');
      } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
        setCameraError('No camera hardware detected on this device.');
      } else if (err?.name === 'NotReadableError' || err?.name === 'TrackStartError') {
        setCameraError('Camera is currently in use by another application. Close the other app and retry.');
      } else {
        setCameraError(err?.message || 'Unable to access device camera.');
      }
    }
  };

  const stopCamera = () => {
    releaseMediaTracks();
    setCameraStatus('stopped');
  };

  const handleToggleFacingMode = async () => {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    if (cameraStatus === 'active') {
      await startCamera(nextFacing);
    }
  };

  const stopAndFinalizeSession = async () => {
    setIsSavingSession(true);
    const snapshotToSave = lastSnapshotBase64;
    const durationSeconds = sessionStartTime ? (Date.now() - sessionStartTime) / 1000 : 0;
    const framesCaptured = sessionFramesCount;
    const peakWorkers = sessionPeakWorkers;
    const violationsTotal = sessionViolationCount;
    const complianceSnapshot = lastCompliance;
    const detectionsSnapshot = lastDetections;

    releaseMediaTracks();
    setCameraStatus('stopped');

    const isCompliant = peakWorkers === 0 ? null : violationsTotal === 0;
    const complianceRate =
      peakWorkers === 0 ? null : Math.max(0, Math.round(100 - Math.min(100, violationsTotal * 5)));
    const modelLabel = selectedModel === 'rtdetr' ? 'RT-DETR-L' : 'YOLO11s';

    try {
      const saveRes = await saveWebcamSessionAPI({
        zone: 'Site Inspection',
        duration_seconds: durationSeconds,
        total_frames: framesCaptured,
        total_workers: peakWorkers,
        total_violations: violationsTotal,
        compliance_rate: complianceRate,
        is_compliant: isCompliant,
        model: selectedModel,
        snapshot_base64: snapshotToSave,
      });

      setFinalSessionReport({
        event_id: saveRes.event_id,
        detection_type: 'webcam',
        timestamp: saveRes.timestamp,
        zone: 'Site Inspection',
        model_loaded: saveRes.model_loaded || modelLabel,
        total_workers: peakWorkers,
        total_violations: violationsTotal,
        compliance_rate: complianceRate,
        is_compliant: isCompliant,
        annotated_image: snapshotToSave || saveRes.snapshot_url,
        inference_time_ms: Math.round(durationSeconds * 1000),
        detections:
          detectionsSnapshot.length > 0
            ? detectionsSnapshot
            : (complianceSnapshot?.workers || []).flatMap((w) =>
                (w.violations || []).map((v) => ({ class_name: v, confidence: 0.9, x1: 0, y1: 0, x2: 0, y2: 0 }))
              ),
      });
    } catch (err) {
      console.warn('Failed to save webcam session:', err);
      setCameraError('Session ended locally, but saving to backend history failed.');
    } finally {
      setIsSavingSession(false);
    }
  };

  useEffect(() => {
    return () => {
      releaseMediaTracks();
    };
  }, [releaseMediaTracks]);

  const isStreaming = cameraStatus === 'active';
  const isStarting = cameraStatus === 'starting';
  const isViolating = lastCompliance && lastCompliance.is_site_compliant === false;
  const hasZeroLiveWorkers = !lastCompliance || lastCompliance.total_workers === 0;

  if (finalSessionReport) {
    return (
      <DetectionResultDashboard
        result={finalSessionReport}
        onReset={() => {
          setFinalSessionReport(null);
          setLastCompliance(null);
          setLastDetections([]);
          setLastSnapshotBase64(null);
          setCameraStatus('idle');
        }}
        onViewHistory={onNavigateHistory}
      />
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6 max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 animate-fade-in">
      {/* Header & Unified Camera Controls */}
      <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl p-4 sm:p-6 shadow-soft flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#173D35]/10 dark:bg-[#2DD4BF]/10 text-[#173D35] dark:text-[#2DD4BF] text-[11px] font-bold tracking-wide uppercase">
              <Camera className="w-3.5 h-3.5 shrink-0" />
              Live Edge Vision Stream
            </span>

            {/* Lifecycle State Pill */}
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
                cameraStatus === 'active'
                  ? 'bg-[#173D35] text-white dark:bg-[#2DD4BF] dark:text-[#111715]'
                  : cameraStatus === 'starting'
                  ? 'bg-[#E6A23C]/15 text-[#E6A23C]'
                  : cameraStatus === 'error'
                  ? 'bg-[#D9534F]/15 text-[#D9534F]'
                  : 'bg-[#F5F7F6] dark:bg-[#141C19] text-[#78827D] border border-[#E2E8E5] dark:border-[#24302B]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  cameraStatus === 'active'
                    ? 'bg-emerald-300 dark:bg-[#111715] animate-pulse'
                    : cameraStatus === 'starting'
                    ? 'bg-[#E6A23C] animate-ping'
                    : cameraStatus === 'error'
                    ? 'bg-[#D9534F]'
                    : 'bg-[#78827D]'
                }`}
              />
              {cameraStatus === 'active'
                ? 'CAMERA ACTIVE'
                : cameraStatus === 'starting'
                ? 'STARTING...'
                : cameraStatus === 'stopped'
                ? 'STOPPED'
                : cameraStatus === 'error'
                ? 'CAMERA ERROR'
                : 'READY'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#202A27] dark:text-[#F5F7F6]">
            Live Webcam Compliance Monitor
          </h1>
          <p className="text-xs text-[#78827D] mt-1">
            Smooth live video overlay with adaptive YOLO11s or RT-DETR-L inference and session audit saving.
          </p>
        </div>

        {/* Single Unified Controls Toolbar */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
          {!isStreaming ? (
            <button
              onClick={() => startCamera()}
              disabled={isStarting}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#173D35] hover:bg-[#1F4E44] dark:bg-[#2DD4BF] dark:hover:bg-[#26B8A5] text-white dark:text-[#111715] font-bold text-xs shadow-soft transition-all active:scale-95 disabled:opacity-60"
            >
              {isStarting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                  <span>Starting Camera...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current shrink-0" />
                  <span>Start Camera</span>
                </>
              )}
            </button>
          ) : (
            <>
              <button
                onClick={stopAndFinalizeSession}
                disabled={isSavingSession}
                className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#173D35] hover:bg-[#1F4E44] dark:bg-[#2DD4BF] dark:hover:bg-[#26B8A5] text-white dark:text-[#111715] font-bold text-xs shadow-soft transition-all"
              >
                <FileCheck className="w-4 h-4 shrink-0" />
                <span>{isSavingSession ? 'Saving...' : 'Stop & Save Audit'}</span>
              </button>
              <button
                onClick={stopCamera}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#D9534F] hover:bg-[#C9302C] text-white font-bold text-xs shadow-soft transition-all"
              >
                <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                <span>Stop</span>
              </button>
            </>
          )}

          {/* Mobile Front / Rear Camera Switcher */}
          <button
            onClick={handleToggleFacingMode}
            disabled={isStarting}
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] text-[#202A27] dark:text-[#F5F7F6] hover:bg-[#EAEFEA] dark:hover:bg-[#1E2925] text-xs font-semibold transition-colors"
            title={hasMultipleCameras ? 'Switch Front / Rear Camera' : 'Toggle camera facing mode'}
          >
            <SwitchCamera className="w-4 h-4 text-[#173D35] dark:text-[#2DD4BF]" />
            <span className="hidden sm:inline">{facingMode === 'user' ? 'Front' : 'Rear'}</span>
          </button>

          <button
            onClick={() => setSoundAlerts(!soundAlerts)}
            className={`p-2.5 rounded-xl border transition-colors ${
              soundAlerts
                ? 'bg-[#B8D8C5]/30 text-[#173D35] border-[#B8D8C5] dark:bg-[#213B32] dark:text-[#2DD4BF] dark:border-[#2DD4BF]/30'
                : 'bg-[#F5F7F6] text-[#78827D] border-[#E2E8E5] dark:bg-[#141C19] dark:border-[#24302B]'
            }`}
            title={soundAlerts ? 'Sound alerts enabled' : 'Sound alerts muted'}
          >
            {soundAlerts ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main Stream & Telemetry Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6">
        {/* Stream Viewport (2 Columns) */}
        <div className="lg:col-span-2 space-y-4 min-w-0">
          <div className="relative bg-[#202A27] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl overflow-hidden aspect-4/3 sm:aspect-video flex items-center justify-center shadow-card">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`w-full h-full object-contain ${isStreaming ? 'block' : 'hidden'}`}
            />

            {/* Smooth Transparent Bounding-Box Overlay Canvas */}
            <canvas
              ref={overlayCanvasRef}
              className={`pointer-events-none absolute inset-0 w-full h-full ${isStreaming ? 'block' : 'hidden'}`}
            />

            <canvas ref={captureCanvasRef} className="hidden" />

            {/* Starting State */}
            {cameraStatus === 'starting' && (
              <div className="text-center p-6 text-white/80">
                <RefreshCw className="w-9 h-9 text-[#2DD4BF] animate-spin mx-auto mb-3" />
                <h3 className="text-sm sm:text-base font-semibold text-white mb-1">
                  Initializing Device Camera...
                </h3>
                <p className="text-xs text-white/60 max-w-xs mx-auto">
                  Approve the browser permission prompt if requested ({facingMode === 'environment' ? 'Rear' : 'Front'} camera).
                </p>
              </div>
            )}

            {/* Idle or Stopped Placeholder (No duplicated button label) */}
            {(cameraStatus === 'idle' || cameraStatus === 'stopped') && (
              <div className="text-center p-6 sm:p-8 text-white/60">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-3 sm:mb-4">
                  {cameraStatus === 'stopped' ? (
                    <CameraOff className="w-7 h-7 sm:w-8 sm:h-8 text-white/40" />
                  ) : (
                    <Camera className="w-7 h-7 sm:w-8 sm:h-8 text-white/40" />
                  )}
                </div>
                <h3 className="text-sm sm:text-base font-semibold text-white mb-1">
                  {cameraStatus === 'stopped' ? 'Camera Feed Stopped' : 'Camera Ready'}
                </h3>
                <p className="text-xs text-white/55 max-w-sm mx-auto">
                  {cameraStatus === 'stopped'
                    ? 'Camera tracks were cleanly released. Click "Start Camera" above to resume live monitoring.'
                    : 'Select YOLO11s or RT-DETR-L below and click "Start Camera" above to begin real-time PPE detection.'}
                </p>
              </div>
            )}

            {/* Camera Error Overlay */}
            {cameraStatus === 'error' && cameraError && (
              <div className="absolute inset-3 sm:inset-4 flex items-center justify-center bg-black/85 backdrop-blur-sm rounded-xl p-5 text-center">
                <div className="max-w-md space-y-3">
                  <AlertTriangle className="w-8 h-8 text-[#D9534F] mx-auto" />
                  <h4 className="text-sm font-bold text-white">Camera Unavailable</h4>
                  <p className="text-xs text-white/75 leading-relaxed">{cameraError}</p>
                  <button
                    onClick={() => startCamera()}
                    className="px-4 py-2 rounded-lg bg-[#173D35] hover:bg-[#1F4E44] text-xs text-white font-semibold"
                  >
                    Retry Start Camera
                  </button>
                </div>
              </div>
            )}

            {/* Active Live Stream HUD */}
            {isStreaming && (
              <>
                <div className="absolute top-3 left-3 flex items-center gap-2 bg-black/70 backdrop-blur-md px-2.5 py-1 rounded-lg border border-white/10 text-white text-[11px] font-mono">
                  <span className="w-2 h-2 rounded-full bg-[#D9534F] animate-pulse" />
                  <span className="font-bold">LIVE</span>
                  <span className="text-white/40">|</span>
                  <span>{selectedModel === 'rtdetr' ? 'RT-DETR-L' : 'YOLO11s'}</span>
                </div>

                <div className="absolute top-3 right-3 flex items-center gap-1.5 bg-black/70 backdrop-blur-md px-2.5 py-1 rounded-lg border border-white/10 text-white text-[11px] font-mono">
                  <Activity className="w-3.5 h-3.5 text-[#2DD4BF]" />
                  <span>{inferenceLatency} ms</span>
                  <span className="text-white/40">|</span>
                  <span>{fps} FPS</span>
                </div>

                {isSwitchingModel && (
                  <div className="absolute top-12 left-1/2 -translate-x-1/2 bg-black/80 px-3 py-1.5 rounded-lg border border-[#2DD4BF]/40 text-[#2DD4BF] text-[11px] font-mono flex items-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Switching model weights...</span>
                  </div>
                )}

                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 bg-black/70 backdrop-blur-md px-3 py-2 rounded-xl border border-white/10 text-white text-[11px]">
                  <div
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold ${
                      hasZeroLiveWorkers
                        ? 'bg-[#78827D] text-white'
                        : isViolating
                        ? 'bg-[#D9534F] text-white animate-pulse'
                        : 'bg-[#173D35] text-white'
                    }`}
                  >
                    {isViolating ? (
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>
                      {hasZeroLiveWorkers
                        ? 'NO WORKERS (N/A)'
                        : isViolating
                        ? 'SAFETY VIOLATION'
                        : 'COMPLIANT'}
                    </span>
                  </div>

                  <span className="text-white/85 font-mono truncate">
                    Frames: {sessionFramesCount} &bull; Detections: {lastDetections.length}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Model Selector & Confidence Controls */}
          <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 rounded-xl shadow-soft space-y-3 text-xs">
            <ModelSelector
              selectedModel={selectedModel}
              onChange={setSelectedModel}
              availableModels={availableModels}
            />

            <div className="pt-3 border-t border-[#E2E8E5] dark:border-[#24302B] flex flex-wrap items-center justify-between gap-4">
              <div className="text-[11px] text-[#78827D]">
                Adaptive frame loop skips overlapping requests automatically during slower CPU model passes.
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <span className="text-[#78827D] shrink-0">Confidence:</span>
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
            </div>
          </div>
        </div>

        {/* Live Session Telemetry & Worker Equipment Audit (1 Column) */}
        <div className="space-y-4 min-w-0">
          <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 sm:p-5 rounded-2xl shadow-soft">
            <h3 className="text-xs font-bold text-[#78827D] uppercase tracking-wider mb-3">
              Live Session Telemetry
            </h3>

            <div className="grid grid-cols-3 lg:grid-cols-1 gap-2.5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between p-3 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
                <span className="text-[11px] sm:text-xs text-[#78827D]">Compliance</span>
                <span
                  className={`text-sm sm:text-base font-bold font-mono ${
                    !lastCompliance || lastCompliance.total_workers === 0 || lastCompliance.compliance_rate === null
                      ? 'text-[#78827D]'
                      : lastCompliance.compliance_rate >= 90
                      ? 'text-[#173D35] dark:text-[#2DD4BF]'
                      : lastCompliance.compliance_rate >= 70
                      ? 'text-[#E6A23C]'
                      : 'text-[#D9534F]'
                  }`}
                >
                  {!lastCompliance
                    ? '—'
                    : lastCompliance.total_workers === 0 || lastCompliance.compliance_rate === null
                    ? 'N/A'
                    : `${lastCompliance.compliance_rate}%`}
                </span>
              </div>

              <div className="flex flex-col lg:flex-row lg:items-center justify-between p-3 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
                <span className="text-[11px] sm:text-xs text-[#78827D]">Workers</span>
                <span className="text-sm sm:text-base font-bold font-mono text-[#202A27] dark:text-[#F5F7F6]">
                  {lastCompliance ? lastCompliance.total_workers : 0}
                </span>
              </div>

              <div className="flex flex-col lg:flex-row lg:items-center justify-between p-3 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
                <span className="text-[11px] sm:text-xs text-[#78827D]">Session Alerts</span>
                <span
                  className={`text-sm sm:text-base font-bold font-mono ${
                    sessionViolationCount > 0 ? 'text-[#D9534F]' : 'text-[#173D35] dark:text-[#2DD4BF]'
                  }`}
                >
                  {sessionViolationCount}
                </span>
              </div>
            </div>
          </div>

          {/* Real-Time Worker Checklist */}
          <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 sm:p-5 rounded-2xl shadow-soft">
            <h3 className="text-xs font-bold text-[#78827D] uppercase tracking-wider mb-3">
              Live Equipment Audit
            </h3>

            {lastCompliance && lastCompliance.workers && lastCompliance.workers.length > 0 ? (
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {lastCompliance.workers.map((w, idx) => {
                  const hasHelmet = w.equipment?.has_helmet ?? w.has_helmet;
                  const hasVest = w.equipment?.has_vest ?? w.has_vest;
                  const hasBoots = w.equipment?.has_boots ?? w.has_boots;
                  const hasGloves = w.equipment?.has_gloves ?? w.has_gloves;
                  const hasGoggles = w.equipment?.has_goggles ?? w.has_goggles;
                  const hasMask = w.equipment?.has_mask ?? w.has_mask;

                  return (
                    <div
                      key={idx}
                      className="p-3 rounded-xl border border-[#E2E8E5] dark:border-[#24302B] bg-[#F5F7F6] dark:bg-[#141C19] text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#202A27] dark:text-[#F5F7F6] font-mono">
                          {w.worker_id}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            w.is_compliant
                              ? 'bg-[#B8D8C5]/30 text-[#173D35] dark:bg-[#213B32] dark:text-[#2DD4BF]'
                              : 'bg-[#D9534F]/10 text-[#D9534F]'
                          }`}
                        >
                          {w.is_compliant ? 'Compliant' : 'Violation'}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-1 text-[11px] text-[#78827D]">
                        <span>
                          Helmet:{' '}
                          <strong className={hasHelmet ? 'text-[#173D35] dark:text-[#2DD4BF]' : 'text-[#D9534F]'}>
                            {hasHelmet ? 'Yes' : 'No'}
                          </strong>
                        </span>
                        <span>
                          Vest:{' '}
                          <strong className={hasVest ? 'text-[#173D35] dark:text-[#2DD4BF]' : 'text-[#D9534F]'}>
                            {hasVest ? 'Yes' : 'No'}
                          </strong>
                        </span>
                        <span>
                          Boots:{' '}
                          <strong className={hasBoots ? 'text-[#173D35] dark:text-[#2DD4BF]' : 'text-[#D9534F]'}>
                            {hasBoots ? 'Yes' : 'No'}
                          </strong>
                        </span>
                        <span>
                          Gloves:{' '}
                          <strong className={hasGloves ? 'text-[#173D35] dark:text-[#2DD4BF]' : 'text-[#78827D]'}>
                            {hasGloves ? 'Yes' : '—'}
                          </strong>
                        </span>
                        <span>
                          Goggles:{' '}
                          <strong className={hasGoggles ? 'text-[#173D35] dark:text-[#2DD4BF]' : 'text-[#78827D]'}>
                            {hasGoggles ? 'Yes' : '—'}
                          </strong>
                        </span>
                        <span>
                          Mask:{' '}
                          <strong className={hasMask ? 'text-[#173D35] dark:text-[#2DD4BF]' : 'text-[#78827D]'}>
                            {hasMask ? 'Yes' : '—'}
                          </strong>
                        </span>
                      </div>

                      {w.violations && w.violations.length > 0 && (
                        <div className="text-[10px] text-[#D9534F] font-medium">
                          Alerts: {w.violations.join(', ')}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-6 text-xs text-[#78827D]">
                No personnel currently in camera frame.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

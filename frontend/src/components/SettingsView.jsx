import React, { useState, useEffect } from 'react';
import {
  Sliders,
  Shield,
  Bell,
  CheckCircle2,
  Save,
  SlidersHorizontal,
  Volume2,
  Lock,
  Info,
  ExternalLink,
  Mail,
  RefreshCw,
} from 'lucide-react';
import { fetchSettingsAPI, updateSettingsAPI } from '../api/client';

const PPE_POLICY_ITEMS = [
  { key: 'helmet', label: 'Safety Helmet (Hardhat)', desc: 'Required head protection for all active site personnel.' },
  { key: 'vest', label: 'High-Visibility Safety Vest', desc: 'Required torso visibility gear around haulage & cranes.' },
  { key: 'boots', label: 'Steel-Toe Safety Boots', desc: 'Checked automatically when lower body / footwear is visible in frame.' },
  { key: 'gloves', label: 'Protective Safety Gloves', desc: 'Hand protection policy for rigging & handling.' },
  { key: 'goggles', label: 'Safety Goggles / Eye Shield', desc: 'Eye protection against dust, sparks, or debris.' },
  { key: 'mask', label: 'Dust / Respiration Mask', desc: 'Respiratory PPE policy for enclosed or dusty zones.' },
];

export default function SettingsView() {
  const [requiredPpe, setRequiredPpe] = useState({
    helmet: true,
    vest: true,
    boots: true,
    gloves: false,
    goggles: false,
    mask: false,
  });

  const [savedNotification, setSavedNotification] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [alarmSoundEnabled, setAlarmSoundEnabled] = useState(true);
  const [autoLockTurnstile, setAutoLockTurnstile] = useState(true);
  const [minConfidence, setMinConfidence] = useState(0.35);
  const [iouThreshold, setIouThreshold] = useState(0.45);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchSettingsAPI()
      .then((data) => {
        if (!active) return;
        if (data) {
          if (typeof data.confidence_threshold === 'number') {
            setMinConfidence(data.confidence_threshold);
          }
          if (typeof data.iou_threshold === 'number') {
            setIouThreshold(data.iou_threshold);
          }
          if (typeof data.audio_alarm === 'boolean') {
            setAlarmSoundEnabled(data.audio_alarm);
          }
          if (typeof data.turnstile_lock === 'boolean') {
            setAutoLockTurnstile(data.turnstile_lock);
          }
          if (data.required_ppe && typeof data.required_ppe === 'object') {
            setRequiredPpe((prev) => ({ ...prev, ...data.required_ppe }));
          }
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const togglePpeRule = (key) => {
    setRequiredPpe((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    setSaveError(null);
    try {
      const res = await updateSettingsAPI({
        confidence_threshold: minConfidence,
        iou_threshold: iouThreshold,
        audio_alarm: alarmSoundEnabled,
        turnstile_lock: autoLockTurnstile,
        required_ppe: requiredPpe,
      });
      if (res?.settings) {
        setMinConfidence(res.settings.confidence_threshold);
        setIouThreshold(res.settings.iou_threshold);
        setAlarmSoundEnabled(res.settings.audio_alarm);
        setAutoLockTurnstile(res.settings.turnstile_lock);
        if (res.settings.required_ppe) setRequiredPpe(res.settings.required_ppe);
      }
      setSavedNotification(true);
      setTimeout(() => setSavedNotification(false), 3500);
    } catch {
      setSaveError('Could not save settings to backend SQLite store. Verify server connectivity.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6 max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 animate-fade-in">
      {/* Header */}
      <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl p-4 sm:p-6 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#173D35]/10 dark:bg-[#2DD4BF]/10 text-[#173D35] dark:text-[#2DD4BF] text-[11px] font-bold tracking-wide uppercase mb-2">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Persisted SQLite Configuration
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#202A27] dark:text-[#F5F7F6]">
            Safety Policy &amp; Inference Settings
          </h1>
          <p className="text-xs text-[#78827D] mt-1">
            Configure site-wide mandatory PPE enforcement, default confidence/IoU thresholds, and alarm behavior persisted across restarts.
          </p>
        </div>

        <button
          onClick={handleSave}
          disabled={loading || isSaving}
          className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#173D35] hover:bg-[#1F4E44] dark:bg-[#2DD4BF] dark:hover:bg-[#26B8A5] text-white dark:text-[#111715] font-bold text-xs shadow-soft transition-all active:scale-95 disabled:opacity-60 shrink-0"
        >
          {isSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{isSaving ? 'Saving...' : 'Save Settings'}</span>
        </button>
      </div>

      {/* Confirmation / Error Pill */}
      {savedNotification && (
        <div className="p-3.5 rounded-xl bg-[#B8D8C5]/30 border border-[#B8D8C5] text-[#173D35] dark:bg-[#213B32] dark:text-[#2DD4BF] dark:border-[#2DD4BF]/30 text-xs font-semibold flex items-center gap-2 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Configuration saved to SQLite database and applied to active detection engines.</span>
        </div>
      )}
      {saveError && (
        <div className="p-3.5 rounded-xl bg-[#D9534F]/10 border border-[#D9534F]/30 text-[#D9534F] text-xs font-semibold">
          {saveError}
        </div>
      )}

      {/* Section 1: AI Detection Hyperparameters */}
      <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl p-4 sm:p-6 shadow-soft space-y-4">
        <h3 className="text-sm font-bold text-[#202A27] dark:text-[#F5F7F6] flex items-center gap-2">
          <Sliders className="w-4 h-4 text-[#173D35] dark:text-[#2DD4BF]" />
          <span>Default Inference Sensitivity Parameters</span>
        </h3>
        <p className="text-xs text-[#78827D]">
          Loaded automatically as defaults in Image, Video, and Live Webcam detection views.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 pt-1">
          <div className="p-4 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] space-y-2">
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-[#202A27] dark:text-[#F5F7F6]">Default Confidence Threshold</span>
              <span className="font-mono font-bold text-[#173D35] dark:text-[#2DD4BF]">{Math.round(minConfidence * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.10"
              max="0.85"
              step="0.05"
              value={minConfidence}
              onChange={(e) => setMinConfidence(parseFloat(e.target.value))}
              className="w-full accent-[#173D35] dark:accent-[#2DD4BF]"
            />
            <p className="text-[10px] text-[#78827D]">
              Higher values reduce false positives; lower values improve sensitivity for small PPE items (goggles, gloves).
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] space-y-2">
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-[#202A27] dark:text-[#F5F7F6]">Default NMS IoU Threshold</span>
              <span className="font-mono font-bold text-[#173D35] dark:text-[#2DD4BF]">{Math.round(iouThreshold * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.20"
              max="0.80"
              step="0.05"
              value={iouThreshold}
              onChange={(e) => setIouThreshold(parseFloat(e.target.value))}
              className="w-full accent-[#173D35] dark:accent-[#2DD4BF]"
            />
            <p className="text-[10px] text-[#78827D]">
              Applied identically by YOLO11s NMS and RT-DETR-L batched NMS deduplication.
            </p>
          </div>
        </div>
      </div>

      {/* Section 2: Site-Wide Mandatory PPE Enforcement */}
      <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl p-4 sm:p-6 shadow-soft space-y-4">
        <h3 className="text-sm font-bold text-[#202A27] dark:text-[#F5F7F6] flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#173D35] dark:text-[#2DD4BF]" />
          <span>Global Site Mandatory PPE Checklist</span>
        </h3>
        <p className="text-xs text-[#78827D]">
          Enforced across all image, video, and webcam compliance evaluations. Footwear requirement automatically skips cropped upper-body / waist-up frames unless an explicit no_boots class is detected.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {PPE_POLICY_ITEMS.map((item) => {
            const enabled = Boolean(requiredPpe[item.key]);
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#202A27] dark:text-[#F5F7F6]">
                    {item.label}
                  </div>
                  <p className="text-[11px] text-[#78827D] mt-0.5">{item.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => togglePpeRule(item.key)}
                  aria-label={`Toggle ${item.label}`}
                  className={`w-11 h-6 shrink-0 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                    enabled ? 'bg-[#173D35] dark:bg-[#2DD4BF]' : 'bg-[#CBD5E1] dark:bg-[#24302B]'
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      enabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 3: Automated Alerts & Interlocks */}
      <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl p-4 sm:p-6 shadow-soft space-y-4">
        <h3 className="text-sm font-bold text-[#202A27] dark:text-[#F5F7F6] flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#173D35] dark:text-[#2DD4BF]" />
          <span>Alerts &amp; Safety Preferences</span>
        </h3>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
            <div>
              <div className="text-xs font-bold text-[#202A27] dark:text-[#F5F7F6] flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-[#173D35] dark:text-[#2DD4BF]" />
                <span>Default Live Webcam Audio Warning</span>
              </div>
              <p className="text-[11px] text-[#78827D] mt-0.5">
                Sound audible tone when non-compliant PPE violations are detected during live monitoring.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAlarmSoundEnabled(!alarmSoundEnabled)}
              className={`w-12 h-6 shrink-0 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                alarmSoundEnabled ? 'bg-[#173D35] dark:bg-[#2DD4BF]' : 'bg-[#E2E8E5] dark:bg-[#24302B]'
              }`}
            >
              <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                alarmSoundEnabled ? 'translate-x-6' : 'translate-x-0'
              }`} />
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
            <div>
              <div className="text-xs font-bold text-[#202A27] dark:text-[#F5F7F6] flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#173D35] dark:text-[#2DD4BF]" />
                <span>Incident Interlock Flagging</span>
              </div>
              <p className="text-[11px] text-[#78827D] mt-0.5">
                Record gate/alarm action status in statutory incident audit logs when violations occur.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAutoLockTurnstile(!autoLockTurnstile)}
              className={`w-12 h-6 shrink-0 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                autoLockTurnstile ? 'bg-[#173D35] dark:bg-[#2DD4BF]' : 'bg-[#E2E8E5] dark:bg-[#24302B]'
              }`}
            >
              <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                autoLockTurnstile ? 'translate-x-6' : 'translate-x-0'
              }`} />
            </button>
          </div>
        </div>
      </div>

      {/* Section 4: Project Credits */}
      <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl p-4 sm:p-6 shadow-soft space-y-4">
        <h3 className="text-sm font-bold text-[#202A27] dark:text-[#F5F7F6] flex items-center gap-2">
          <Info className="w-4 h-4 text-[#173D35] dark:text-[#2DD4BF]" />
          <span>Project Credits &amp; Developer Information</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-3.5 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] flex items-center justify-between">
            <div>
              <span className="text-[10px] text-[#78827D] block">GitHub Repository &amp; Profile</span>
              <a
                href="https://github.com/Ajaz002"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[#173D35] dark:text-[#2DD4BF] hover:underline flex items-center gap-1 font-mono mt-0.5"
              >
                <span>github.com/Ajaz002</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] flex items-center justify-between">
            <div>
              <span className="text-[10px] text-[#78827D] block">Developer Direct Email</span>
              <a
                href="mailto:ajaz90450@gmail.com"
                className="font-bold text-[#173D35] dark:text-[#2DD4BF] hover:underline flex items-center gap-1 font-mono mt-0.5"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>ajaz90450@gmail.com</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

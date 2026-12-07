import React, { useState, useEffect } from 'react';
import {
  Users,
  ShieldCheck,
  AlertTriangle,
  Scan,
  Camera,
  Video,
  Clock,
  Cpu,
  ArrowRight,
  GitCompare,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { fetchAnalyticsAPI, fetchHistoryAPI } from '../api/client';

export default function DashboardView({ onNavigate }) {
  const [analytics, setAnalytics] = useState(null);
  const [recentLogs, setRecentLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchAnalyticsAPI('all'), fetchHistoryAPI(6)])
      .then(([analyticsData, historyData]) => {
        if (analyticsData) setAnalytics(analyticsData);
        if (historyData?.events) setRecentLogs(historyData.events);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const isEmpty = !analytics || analytics.is_empty || analytics.total_detections === 0;
  const totalScans = analytics?.total_detections ?? 0;
  const totalWorkers = analytics?.total_workers ?? 0;
  const totalViolations = analytics?.total_violations ?? 0;
  const complianceRate = analytics?.compliance_rate;

  const trendData = (analytics?.scan_trend || [])
    .filter((pt) => pt.compliance_rate !== null && pt.compliance_rate !== undefined)
    .map((pt) => ({
      name: pt.event_id,
      compliance: pt.compliance_rate,
      violations: pt.violations,
      model: pt.model_name,
    }));

  const modelBreakdown = analytics?.model_breakdown || [];

  return (
    <div className="space-y-5 sm:space-y-6 max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 animate-fade-in">
      {/* Executive Header */}
      <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl p-4 sm:p-6 shadow-soft flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold tracking-wide uppercase mb-2 font-mono bg-[#B8D8C5]/35 text-[#173D35] dark:bg-[#213B32] dark:text-[#2DD4BF] border border-[#B8D8C5]/70 dark:border-[#2DD4BF]/30">
            <span className="w-1.5 h-1.5 rounded-full bg-[#173D35] dark:bg-[#2DD4BF] animate-pulse" />
            {isEmpty ? 'DATABASE READY — RUN A SCAN TO POPULATE' : 'LIVE SQLITE TELEMETRY'}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#202A27] dark:text-[#F5F7F6]">
            Safety Compliance Command Center
          </h1>
          <p className="text-xs text-[#78827D] mt-1 max-w-2xl">
            Dual-model PPE compliance monitoring across photographic, video, and live camera streams powered by YOLO11s and RT-DETR-L.
          </p>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={() => onNavigate('image-detect')}
            className="flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2.5 sm:py-2 rounded-xl bg-[#173D35] hover:bg-[#1F4E44] dark:bg-[#2DD4BF] dark:hover:bg-[#26B8A5] text-white dark:text-[#111715] text-xs font-semibold shadow-soft transition-all"
          >
            <Scan className="w-3.5 h-3.5 shrink-0" />
            <span>Image</span>
          </button>

          <button
            onClick={() => onNavigate('video-detect')}
            className="flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2.5 sm:py-2 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] text-[#202A27] dark:text-[#F5F7F6] text-xs font-semibold hover:bg-[#EAEFEA] dark:hover:bg-[#1E2925] transition-all"
          >
            <Video className="w-3.5 h-3.5 text-[#78827D] shrink-0" />
            <span>Video</span>
          </button>

          <button
            onClick={() => onNavigate('webcam')}
            className="flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2.5 sm:py-2 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] text-[#202A27] dark:text-[#F5F7F6] text-xs font-semibold hover:bg-[#EAEFEA] dark:hover:bg-[#1E2925] transition-all"
          >
            <Camera className="w-3.5 h-3.5 text-[#78827D] shrink-0" />
            <span>Webcam</span>
          </button>
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 sm:p-5 rounded-2xl shadow-soft flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#78827D] mb-2">
            <span className="text-[11px] sm:text-xs font-semibold">Compliance Rate</span>
            <ShieldCheck className="w-4 h-4 text-[#173D35] dark:text-[#2DD4BF] shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold font-mono text-[#173D35] dark:text-[#2DD4BF]">
            {loading ? '...' : complianceRate === null || complianceRate === undefined ? 'N/A' : `${complianceRate}%`}
          </div>
          <span className="text-[11px] text-[#78827D] mt-2">
            {isEmpty
              ? 'No scans recorded yet'
              : complianceRate === null
              ? 'No scans with workers yet'
              : `${analytics.compliant_scans}/${analytics.compliant_scans + analytics.violation_scans} compliant`}
          </span>
        </div>

        <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 sm:p-5 rounded-2xl shadow-soft flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#78827D] mb-2">
            <span className="text-[11px] sm:text-xs font-semibold">Workers Audited</span>
            <Users className="w-4 h-4 text-[#202A27] dark:text-[#F5F7F6] shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold font-mono text-[#202A27] dark:text-[#F5F7F6]">
            {loading ? '...' : totalWorkers}
          </div>
          <span className="text-[11px] text-[#78827D] mt-2">
            Across {totalScans} total audit(s)
          </span>
        </div>

        <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 sm:p-5 rounded-2xl shadow-soft flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#78827D] mb-2">
            <span className="text-[11px] sm:text-xs font-semibold">PPE Items Located</span>
            <Scan className="w-4 h-4 text-[#173D35] dark:text-[#2DD4BF] shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold font-mono text-[#202A27] dark:text-[#F5F7F6]">
            {loading ? '...' : analytics?.total_ppe_items ?? 0}
          </div>
          <span className="text-[11px] text-[#78827D] mt-2">
            Helmets, vests, gloves, boots
          </span>
        </div>

        <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 sm:p-5 rounded-2xl shadow-soft flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#78827D] mb-2">
            <span className="text-[11px] sm:text-xs font-semibold">Violations Logged</span>
            <AlertTriangle className="w-4 h-4 text-[#D9534F] shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold font-mono text-[#D9534F]">
            {loading ? '...' : totalViolations}
          </div>
          <span className="text-[11px] text-[#78827D] mt-2">
            Direct &amp; gear-missing tags
          </span>
        </div>
      </div>

      {/* Modality & Dual-Model Activity Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        {/* Modality Summary */}
        <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl p-4 sm:p-5 shadow-soft">
          <h2 className="text-xs font-bold text-[#78827D] uppercase tracking-wider mb-3">
            Inspection Channels
          </h2>
          <div className="grid grid-cols-3 gap-3">
            <button
              onClick={() => onNavigate('image-detect')}
              className="p-3 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] hover:border-[#173D35] dark:hover:border-[#2DD4BF] transition-all text-left"
            >
              <Scan className="w-4 h-4 text-[#173D35] dark:text-[#2DD4BF] mb-2" />
              <div className="text-lg sm:text-xl font-bold font-mono text-[#202A27] dark:text-[#F5F7F6]">
                {analytics?.total_images ?? 0}
              </div>
              <div className="text-[11px] text-[#78827D]">Images</div>
            </button>

            <button
              onClick={() => onNavigate('video-detect')}
              className="p-3 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] hover:border-[#173D35] dark:hover:border-[#2DD4BF] transition-all text-left"
            >
              <Video className="w-4 h-4 text-[#173D35] dark:text-[#2DD4BF] mb-2" />
              <div className="text-lg sm:text-xl font-bold font-mono text-[#202A27] dark:text-[#F5F7F6]">
                {analytics?.total_videos ?? 0}
              </div>
              <div className="text-[11px] text-[#78827D]">Videos</div>
            </button>

            <button
              onClick={() => onNavigate('webcam')}
              className="p-3 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] hover:border-[#173D35] dark:hover:border-[#2DD4BF] transition-all text-left"
            >
              <Camera className="w-4 h-4 text-[#173D35] dark:text-[#2DD4BF] mb-2" />
              <div className="text-lg sm:text-xl font-bold font-mono text-[#202A27] dark:text-[#F5F7F6]">
                {analytics?.total_webcam ?? 0}
              </div>
              <div className="text-[11px] text-[#78827D]">Webcam</div>
            </button>
          </div>
        </div>

        {/* AI Engine Usage Breakdown */}
        <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl p-4 sm:p-5 shadow-soft flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-xs font-bold text-[#78827D] uppercase tracking-wider flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-[#173D35] dark:text-[#2DD4BF] shrink-0" />
              <span>Model Inference Distribution</span>
            </h2>
            <button
              onClick={() => onNavigate('model-comparison')}
              className="text-[11px] font-semibold text-[#173D35] dark:text-[#2DD4BF] hover:underline flex items-center gap-1 shrink-0"
            >
              <GitCompare className="w-3 h-3" />
              <span>Compare Models</span>
            </button>
          </div>

          {modelBreakdown.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {modelBreakdown.map((m) => (
                <div
                  key={m.model_name}
                  className="p-3 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] flex items-center justify-between"
                >
                  <div>
                    <div className="text-xs font-bold font-mono text-[#202A27] dark:text-[#F5F7F6]">
                      {m.model_name}
                    </div>
                    <div className="text-[11px] text-[#78827D] mt-0.5">
                      Avg: {m.avg_inference_ms} ms
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold font-mono text-[#173D35] dark:text-[#2DD4BF]">
                      {m.scans}
                    </div>
                    <div className="text-[10px] text-[#78827D]">scans</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] text-xs text-[#78827D] text-center">
              Run image, video, or webcam scans to view YOLO11s vs RT-DETR-L production telemetry.
            </div>
          )}
        </div>
      </div>

      {/* Main Chart + Recent Audit Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6">
        {/* Compliance Trajectory Chart (2 Columns) */}
        <div className="lg:col-span-2 bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 sm:p-6 rounded-2xl shadow-soft min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-bold text-[#202A27] dark:text-[#F5F7F6]">
                Recorded Scan Compliance Trajectory (%)
              </h3>
              <p className="text-xs text-[#78827D]">
                Actual worker-level compliance percentage across recent logged inspections
              </p>
            </div>
            <button
              onClick={() => onNavigate('analytics')}
              className="text-xs font-semibold text-[#173D35] dark:text-[#2DD4BF] hover:underline flex items-center gap-1"
            >
              <span>Deep PPE Analytics</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {trendData.length > 0 ? (
            <div className="h-60 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="dashComplianceGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#173D35" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#173D35" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E5" opacity={0.4} vertical={false} />
                  <XAxis dataKey="name" stroke="#78827D" fontSize={10} tickLine={false} />
                  <YAxis domain={[0, 100]} stroke="#78827D" fontSize={11} tickLine={false} unit="%" />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="compliance"
                    name="Compliance (%)"
                    stroke="#173D35"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#dashComplianceGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-60 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-dashed border-[#E2E8E5] dark:border-[#24302B] flex flex-col items-center justify-center p-6 text-center">
              <Scan className="w-7 h-7 text-[#78827D]/50 mb-2" />
              <p className="text-xs font-semibold text-[#202A27] dark:text-[#F5F7F6]">
                No worker compliance chart points yet
              </p>
              <p className="text-[11px] text-[#78827D] mt-1 max-w-sm">
                Analyze an image, video, or live webcam feed to populate real compliance metrics here.
              </p>
            </div>
          )}
        </div>

        {/* Recent Detection Activity (1 Column) */}
        <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 sm:p-6 rounded-2xl shadow-soft flex flex-col justify-between min-w-0">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-sm font-bold text-[#202A27] dark:text-[#F5F7F6]">
                Recent Audit Trail
              </h3>
              <Clock className="w-4 h-4 text-[#78827D]" />
            </div>
            <p className="text-xs text-[#78827D] mb-4">Latest logged scans in SQLite</p>

            {recentLogs.length > 0 ? (
              <div className="space-y-2.5">
                {recentLogs.slice(0, 5).map((log) => (
                  <div
                    key={log.id}
                    onClick={() => onNavigate('history')}
                    className="p-2.5 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] hover:bg-[#EAEFEA] dark:hover:bg-[#1E2925] cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs mb-1">
                      <span className="font-mono font-bold text-[#202A27] dark:text-[#F5F7F6] truncate">
                        {log.id}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.2 rounded-full shrink-0 ${
                          log.total_persons === 0
                            ? 'bg-[#78827D]/15 text-[#78827D]'
                            : log.is_compliant
                            ? 'bg-[#B8D8C5]/30 text-[#173D35] dark:bg-[#213B32] dark:text-[#2DD4BF]'
                            : 'bg-[#D9534F]/10 text-[#D9534F]'
                        }`}
                      >
                        {log.total_persons === 0
                          ? 'N/A'
                          : log.is_compliant
                          ? 'Compliant'
                          : 'Violation'}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#78827D] flex items-center justify-between gap-2">
                      <span className="font-mono truncate">{log.model_name || 'YOLO11s'}</span>
                      <span className="truncate">{log.timestamp}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-[#78827D]">
                No recorded events in database yet.
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[#E2E8E5] dark:border-[#24302B] mt-4">
            <button
              onClick={() => onNavigate('history')}
              className="w-full py-2.5 rounded-xl bg-[#173D35] hover:bg-[#1F4E44] dark:bg-[#2DD4BF] dark:hover:bg-[#26B8A5] text-white dark:text-[#111715] text-xs font-semibold shadow-soft transition-all"
            >
              View Full Audit Trail
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

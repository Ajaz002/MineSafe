import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  HardHat,
  Shirt,
  Glasses,
  Footprints,
  Hand,
  ShieldAlert,
  RefreshCw,
  AlertTriangle,
  Truck,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { fetchAnalyticsAPI } from '../api/client';

export default function AnalyticsView() {
  const [modelFilter, setModelFilter] = useState('all'); // 'all' | 'yolo11s' | 'rtdetr'
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchAnalyticsAPI(modelFilter)
      .then((data) => {
        setAnalytics(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [modelFilter]);

  const getEquipmentIcon = (name) => {
    switch (name) {
      case 'Head Protection':
        return <HardHat className="w-4 h-4 text-[#173D35] dark:text-[#2DD4BF]" />;
      case 'Torso Visibility':
        return <Shirt className="w-4 h-4 text-[#173D35] dark:text-[#2DD4BF]" />;
      case 'Hand Protection':
        return <Hand className="w-4 h-4 text-[#173D35] dark:text-[#2DD4BF]" />;
      case 'Eye Protection':
        return <Glasses className="w-4 h-4 text-[#173D35] dark:text-[#2DD4BF]" />;
      case 'Footwear Safety':
        return <Footprints className="w-4 h-4 text-[#173D35] dark:text-[#2DD4BF]" />;
      default:
        return <ShieldAlert className="w-4 h-4 text-[#173D35] dark:text-[#2DD4BF]" />;
    }
  };

  const equipmentList = analytics?.equipment_stats || [];
  const violationDist = analytics?.violation_distribution || [];
  const classDist = (analytics?.class_distribution || []).filter((c) => c.count > 0);
  const trendData = (analytics?.scan_trend || []).filter(
    (pt) => pt.compliance_rate !== null && pt.compliance_rate !== undefined
  );
  const topViolation = [...violationDist].sort((a, b) => b.count - a.count)[0];

  return (
    <div className="space-y-5 sm:space-y-6 max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 animate-fade-in">
      {/* Header & Real Model Filter */}
      <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl p-4 sm:p-6 shadow-soft flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#173D35]/10 dark:bg-[#2DD4BF]/10 text-[#173D35] dark:text-[#2DD4BF] text-[11px] font-bold tracking-wide uppercase mb-2">
            <BarChart3 className="w-3.5 h-3.5 shrink-0" />
            Database-Backed PPE Intelligence
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#202A27] dark:text-[#F5F7F6]">
            PPE Compliance &amp; Class Detection Analytics
          </h1>
          <p className="text-xs text-[#78827D] mt-1">
            Real SQLite distributions across all 13 PPE classes, violation types, and scan compliance trajectories.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-[#78827D] font-medium">Filter Model:</span>
          <select
            value={modelFilter}
            onChange={(e) => setModelFilter(e.target.value)}
            className="bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] px-3 py-2 rounded-xl text-xs font-semibold text-[#202A27] dark:text-[#F5F7F6] focus:outline-none"
          >
            <option value="all">All Models (Combined)</option>
            <option value="yolo11s">YOLO11s Only</option>
            <option value="rtdetr">RT-DETR-L Only</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-xs text-[#78827D]">
          <RefreshCw className="w-4 h-4 animate-spin" />
          <span>Querying SQLite safety analytics...</span>
        </div>
      ) : (
        <>
          {/* Analytics Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 sm:p-5 rounded-2xl shadow-soft">
              <span className="text-[11px] sm:text-xs font-semibold text-[#78827D]">Mean Scan Compliance</span>
              <div className="text-2xl font-bold font-mono text-[#173D35] dark:text-[#2DD4BF] mt-1">
                {analytics?.compliance_rate === null || analytics?.compliance_rate === undefined
                  ? 'N/A'
                  : `${analytics.compliance_rate}%`}
              </div>
              <span className="text-[11px] text-[#78827D]">
                Across {analytics?.total_detections ?? 0} scan(s)
              </span>
            </div>

            <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 sm:p-5 rounded-2xl shadow-soft">
              <span className="text-[11px] sm:text-xs font-semibold text-[#78827D]">Top Violation Class</span>
              <div className="text-lg sm:text-xl font-bold text-[#D9534F] mt-1 truncate">
                {topViolation && topViolation.count > 0 ? topViolation.name : 'None Recorded'}
              </div>
              <span className="text-[11px] text-[#78827D]">
                {topViolation && topViolation.count > 0
                  ? `${topViolation.count} violation detection(s)`
                  : 'Zero direct violations logged'}
              </span>
            </div>

            <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 sm:p-5 rounded-2xl shadow-soft">
              <span className="text-[11px] sm:text-xs font-semibold text-[#78827D]">Scan Outcomes</span>
              <div className="text-lg sm:text-xl font-bold font-mono text-[#202A27] dark:text-[#F5F7F6] mt-1">
                {analytics?.compliant_scans ?? 0} Pass / {analytics?.violation_scans ?? 0} Fail
              </div>
              <span className="text-[11px] text-[#78827D]">
                {analytics?.indeterminate_scans ?? 0} scan(s) with 0 workers
              </span>
            </div>

            <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 sm:p-5 rounded-2xl shadow-soft">
              <span className="text-[11px] sm:text-xs font-semibold text-[#78827D] flex items-center gap-1">
                <Truck className="w-3.5 h-3.5 text-[#E6A23C]" />
                Machinery Detections
              </span>
              <div className="text-2xl font-bold font-mono text-[#E6A23C] mt-1">
                {analytics?.machinery_detections ?? 0}
              </div>
              <span className="text-[11px] text-[#78827D]">Forklift / heavy vehicle boxes</span>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
            {/* Chart 1: Direct Violation Breakdown */}
            <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 sm:p-6 rounded-2xl shadow-soft min-w-0">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-sm font-bold text-[#202A27] dark:text-[#F5F7F6]">
                    Violation Detections by Category
                  </h3>
                  <p className="text-xs text-[#78827D]">
                    Actual missing-PPE class counts stored in SQLite
                  </p>
                </div>
                <span className="text-xs font-mono font-semibold text-[#78827D]">
                  {violationDist.reduce((s, d) => s + d.count, 0)} tags
                </span>
              </div>

              <div className="h-64 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={violationDist} margin={{ top: 10, right: 10, left: -20, bottom: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E5" opacity={0.4} vertical={false} />
                    <XAxis dataKey="name" stroke="#78827D" fontSize={10} tickLine={false} interval={0} angle={-12} textAnchor="end" height={45} />
                    <YAxis allowDecimals={false} stroke="#78827D" fontSize={11} tickLine={false} />
                    <Tooltip />
                    <Bar dataKey="count" name="Detections" radius={[6, 6, 0, 0]}>
                      {violationDist.map((entry, idx) => (
                        <Cell
                          key={`vcell-${idx}`}
                          fill={entry.count > 0 ? (idx === 0 ? '#D9534F' : '#E6A23C') : '#CBD5E1'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 2: All 13 Classes Detected Frequency OR Compliance Trend */}
            <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 sm:p-6 rounded-2xl shadow-soft min-w-0">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-sm font-bold text-[#202A27] dark:text-[#F5F7F6]">
                    13-Class Object Detections Frequency
                  </h3>
                  <p className="text-xs text-[#78827D]">
                    Distribution of detected classes across stored audits
                  </p>
                </div>
              </div>

              {classDist.length > 0 ? (
                <div className="h-64 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={classDist} margin={{ top: 10, right: 10, left: -20, bottom: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E5" opacity={0.4} vertical={false} />
                      <XAxis dataKey="class_name" stroke="#78827D" fontSize={10} tickLine={false} angle={-20} textAnchor="end" height={45} />
                      <YAxis allowDecimals={false} stroke="#78827D" fontSize={11} tickLine={false} />
                      <Tooltip />
                      <Bar dataKey="count" name="Objects" radius={[6, 6, 0, 0]}>
                        {classDist.map((entry, idx) => (
                          <Cell
                            key={`ccell-${idx}`}
                            fill={
                              entry.class_name.startsWith('no_')
                                ? '#D9534F'
                                : entry.class_name === 'forklift'
                                ? '#E6A23C'
                                : '#173D35'
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-64 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] flex flex-col items-center justify-center p-6 text-center text-xs text-[#78827D]">
                  <AlertTriangle className="w-6 h-6 opacity-50 mb-2" />
                  No detected object records match this filter yet.
                </div>
              )}
            </div>
          </div>

          {/* Scan-by-Scan Compliance Trajectory */}
          {trendData.length > 0 && (
            <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-4 sm:p-6 rounded-2xl shadow-soft min-w-0">
              <div className="mb-4">
                <h3 className="text-sm font-bold text-[#202A27] dark:text-[#F5F7F6]">
                  Chronological Compliance History (%)
                </h3>
                <p className="text-xs text-[#78827D]">
                  Last {trendData.length} worker-bearing inspections stored in SQLite
                </p>
              </div>
              <div className="h-56 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="analyticsComplianceGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#173D35" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#173D35" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E5" opacity={0.4} vertical={false} />
                    <XAxis dataKey="event_id" stroke="#78827D" fontSize={10} tickLine={false} />
                    <YAxis domain={[0, 100]} stroke="#78827D" fontSize={11} tickLine={false} unit="%" />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="compliance_rate"
                      name="Compliance (%)"
                      stroke="#173D35"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#analyticsComplianceGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Equipment Detailed Breakdown (Real DB Stats) */}
          <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl p-4 sm:p-6 shadow-soft">
            <h3 className="text-sm font-bold text-[#202A27] dark:text-[#F5F7F6] mb-1">
              PPE Category Detection Breakdown
            </h3>
            <p className="text-xs text-[#78827D] mb-4">
              Positive equipment detections vs logged violation detections per protective gear category
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
              {equipmentList.map((eq, i) => (
                <div
                  key={i}
                  className="p-4 rounded-xl border border-[#E2E8E5] dark:border-[#24302B] bg-[#F5F7F6] dark:bg-[#141C19] flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2.5 rounded-lg bg-white dark:bg-[#19221F] shadow-sm shrink-0">
                      {getEquipmentIcon(eq.name)}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-[#202A27] dark:text-[#F5F7F6] truncate">
                        {eq.item}
                      </h4>
                      <span className="text-[11px] text-[#78827D] block">
                        {eq.detections} worn &bull; {eq.violations} violation(s)
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className={`text-base font-bold font-mono ${
                        eq.compliant_rate === null
                          ? 'text-[#78827D]'
                          : eq.compliant_rate >= 90
                          ? 'text-[#173D35] dark:text-[#2DD4BF]'
                          : eq.compliant_rate >= 75
                          ? 'text-[#E6A23C]'
                          : 'text-[#D9534F]'
                      }`}
                    >
                      {eq.compliant_rate === null ? 'N/A' : `${eq.compliant_rate}%`}
                    </div>
                    <span className="text-[10px] text-[#78827D]">Adherence</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

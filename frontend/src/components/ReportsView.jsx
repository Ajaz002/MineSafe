import React, { useState, useEffect } from 'react';
import {
  Download,
  Printer,
  CheckCircle2,
  AlertTriangle,
  FileCheck,
  RefreshCw,
} from 'lucide-react';
import { fetchReportsSummaryAPI, getReportExportCsvUrl } from '../api/client';

export default function ReportsView() {
  const [report, setReport] = useState(null);
  const [modelFilter, setModelFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchReportsSummaryAPI(modelFilter)
      .then((data) => {
        setReport(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [modelFilter]);

  const handleExportCSV = (reportType) => {
    const url = getReportExportCsvUrl(reportType);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `minesafe_${reportType}_report.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const complianceRate = report?.overall_compliance_rate;
  const equipmentList = report?.equipment_stats || [];
  const recentEvents = report?.recent_events || [];

  return (
    <div className="space-y-5 sm:space-y-6 max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 animate-fade-in">
      {/* Header */}
      <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl p-4 sm:p-6 shadow-soft flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#173D35]/10 dark:bg-[#2DD4BF]/10 text-[#173D35] dark:text-[#2DD4BF] text-[11px] font-bold tracking-wide uppercase mb-2">
            <FileCheck className="w-3.5 h-3.5 shrink-0" />
            Statutory Safety Audit &amp; Exports
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#202A27] dark:text-[#F5F7F6]">
            OSHA / MSHA Compliance Reports
          </h1>
          <p className="text-xs text-[#78827D] mt-1">
            Official database-backed inspection certificates, equipment compliance summaries, and downloadable CSV audit logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={modelFilter}
            onChange={(e) => setModelFilter(e.target.value)}
            className="bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] px-3 py-2 rounded-xl text-xs font-semibold text-[#202A27] dark:text-[#F5F7F6] focus:outline-none"
          >
            <option value="all">All Models</option>
            <option value="yolo11s">YOLO11s Only</option>
            <option value="rtdetr">RT-DETR-L Only</option>
          </select>

          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] text-[#202A27] dark:text-[#F5F7F6] hover:bg-[#EAEFEA] text-xs font-semibold transition-all shadow-soft"
          >
            <Printer className="w-3.5 h-3.5 text-[#78827D]" />
            <span>Print</span>
          </button>

          <button
            onClick={() => handleExportCSV('events')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#173D35] hover:bg-[#1F4E44] dark:bg-[#2DD4BF] dark:hover:bg-[#26B8A5] text-white dark:text-[#111715] font-bold text-xs shadow-soft transition-all"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Events CSV</span>
          </button>

          <button
            onClick={() => handleExportCSV('incidents')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] text-[#202A27] dark:text-[#F5F7F6] hover:bg-[#EAEFEA] text-xs font-semibold transition-all"
          >
            <Download className="w-3.5 h-3.5 text-[#D9534F]" />
            <span>Incidents CSV</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-xs text-[#78827D]">
          <RefreshCw className="w-4 h-4 animate-spin" />
          <span>Compiling live SQLite compliance report...</span>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl p-4 sm:p-8 shadow-card space-y-6 sm:space-y-8">
          {/* Document Header */}
          <div className="border-b border-[#E2E8E5] dark:border-[#24302B] pb-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="font-mono text-xs font-bold text-[#173D35] dark:text-[#2DD4BF] uppercase tracking-wider">
                  REPORT REF: {report?.report_ref || 'MS-LIVE'}
                </span>
                {report?.is_empty && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-400 font-bold">
                    NO SCANS RECORDED YET
                  </span>
                )}
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-[#202A27] dark:text-[#F5F7F6]">
                Workplace Safety &amp; PPE Adherence Audit Report
              </h2>
              <p className="text-xs text-[#78827D] mt-0.5">
                {report?.certified_by}
              </p>
            </div>

            <div className="text-left md:text-right text-xs text-[#78827D] space-y-0.5 font-mono">
              <div>Scope: {report?.model_filter || 'All Models'}</div>
              <div>Generated: {report?.generated_at}</div>
              <div>
                Status:{' '}
                <strong
                  className={
                    complianceRate === null || complianceRate === undefined
                      ? 'text-[#78827D]'
                      : complianceRate >= 90
                      ? 'text-[#173D35] dark:text-[#2DD4BF]'
                      : 'text-[#D9534F]'
                  }
                >
                  {report?.benchmark_status}
                </strong>
              </div>
            </div>
          </div>

          {/* Audit Metrics Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="p-4 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
              <span className="text-[11px] text-[#78827D] block">Overall Compliance</span>
              <span className="text-xl sm:text-2xl font-bold font-mono text-[#173D35] dark:text-[#2DD4BF]">
                {complianceRate === null || complianceRate === undefined ? 'N/A' : `${complianceRate}%`}
              </span>
              <span className="text-[10px] text-[#78827D] block mt-0.5">OSHA Target: &ge; 90.0%</span>
            </div>

            <div className="p-4 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
              <span className="text-[11px] text-[#78827D] block">Audited Scans</span>
              <span className="text-xl sm:text-2xl font-bold font-mono text-[#202A27] dark:text-[#F5F7F6]">
                {report?.total_scans ?? 0}
              </span>
              <span className="text-[10px] text-[#78827D] block mt-0.5">
                {report?.compliant_scans ?? 0} passed / {report?.violation_scans ?? 0} failed
              </span>
            </div>

            <div className="p-4 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
              <span className="text-[11px] text-[#78827D] block">Violations Logged</span>
              <span className="text-xl sm:text-2xl font-bold font-mono text-[#D9534F]">
                {report?.violations_logged ?? 0}
              </span>
              <span className="text-[10px] text-[#D9534F] block mt-0.5">
                {report?.incidents_logged ?? 0} incident records
              </span>
            </div>

            <div className="p-4 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
              <span className="text-[11px] text-[#78827D] block">Personnel Evaluated</span>
              <span className="text-xl sm:text-2xl font-bold font-mono text-[#202A27] dark:text-[#F5F7F6]">
                {report?.total_workers_audited ?? 0}
              </span>
              <span className="text-[10px] text-[#78827D] block mt-0.5">Across recorded inspections</span>
            </div>
          </div>

          {/* Section 1: Equipment Breakdown Table */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-[#78827D] uppercase tracking-wider">
              1. Equipment Category Compliance Summary
            </h3>

            <div className="border border-[#E2E8E5] dark:border-[#24302B] rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[540px]">
                <thead className="bg-[#F5F7F6] dark:bg-[#141C19] text-[#78827D] font-bold text-[10px] uppercase">
                  <tr>
                    <th className="px-4 py-3">Equipment Item</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Detected</th>
                    <th className="px-4 py-3">Violations</th>
                    <th className="px-4 py-3">Adherence</th>
                    <th className="px-4 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8E5] dark:divide-[#24302B]">
                  {equipmentList.map((eq, i) => (
                    <tr key={i} className="hover:bg-[#F5F7F6]/50 dark:hover:bg-[#141C19]/50">
                      <td className="px-4 py-3 font-semibold text-[#202A27] dark:text-[#F5F7F6]">{eq.item}</td>
                      <td className="px-4 py-3 text-[#78827D]">{eq.name}</td>
                      <td className="px-4 py-3 font-mono text-[#202A27] dark:text-[#F5F7F6]">{eq.detections}</td>
                      <td className="px-4 py-3 font-mono font-medium text-[#D9534F]">{eq.violations}</td>
                      <td className="px-4 py-3 font-mono font-bold text-[#173D35] dark:text-[#2DD4BF]">
                        {eq.compliant_rate === null ? 'N/A' : `${eq.compliant_rate}%`}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            eq.status === 'NO DATA'
                              ? 'bg-[#78827D]/10 text-[#78827D]'
                              : eq.status === 'PASSED'
                              ? 'bg-[#B8D8C5]/30 text-[#173D35] dark:bg-[#213B32] dark:text-[#2DD4BF]'
                              : 'bg-[#D9534F]/10 text-[#D9534F]'
                          }`}
                        >
                          {eq.status === 'PASSED' ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : eq.status === 'FLAGGED' ? (
                            <AlertTriangle className="w-3 h-3" />
                          ) : null}
                          {eq.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 2: Recent Audit Ledger */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-[#78827D] uppercase tracking-wider">
              2. Recorded Inspection Ledger (SQLite Audit Trail)
            </h3>

            {recentEvents.length > 0 ? (
              <div className="border border-[#E2E8E5] dark:border-[#24302B] rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[600px]">
                  <thead className="bg-[#F5F7F6] dark:bg-[#141C19] text-[#78827D] font-bold text-[10px] uppercase">
                    <tr>
                      <th className="px-4 py-3">Event ID</th>
                      <th className="px-4 py-3">Timestamp</th>
                      <th className="px-4 py-3">Channel</th>
                      <th className="px-4 py-3">Model</th>
                      <th className="px-4 py-3">Workers</th>
                      <th className="px-4 py-3">Violations</th>
                      <th className="px-4 py-3 text-right">Compliance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8E5] dark:divide-[#24302B]">
                    {recentEvents.slice(0, 12).map((evt) => (
                      <tr key={evt.id} className="hover:bg-[#F5F7F6]/50 dark:hover:bg-[#141C19]/50">
                        <td className="px-4 py-2.5 font-mono font-bold text-[#202A27] dark:text-[#F5F7F6]">
                          {evt.id}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[#78827D] text-[11px]">{evt.timestamp}</td>
                        <td className="px-4 py-2.5 uppercase font-mono text-[11px] text-[#78827D]">
                          {evt.source_type}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[#173D35] dark:text-[#2DD4BF] font-semibold">
                          {evt.model_name}
                        </td>
                        <td className="px-4 py-2.5 font-mono">{evt.total_persons}</td>
                        <td className="px-4 py-2.5 font-mono text-[#D9534F]">{evt.total_violations}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold">
                          {evt.total_persons === 0 || evt.compliance_rate === null
                            ? 'N/A'
                            : `${evt.compliance_rate}%`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-6 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] text-center text-xs text-[#78827D]">
                No inspection audits have been recorded yet. Complete a detection scan to generate audit ledger rows.
              </div>
            )}
          </div>

          {/* Document Sign-off Footer */}
          <div className="pt-5 border-t border-[#E2E8E5] dark:border-[#24302B] flex flex-col sm:flex-row sm:items-center justify-between text-xs text-[#78827D] gap-3">
            <div>
              <span className="font-semibold text-[#202A27] dark:text-[#F5F7F6] block">
                Verified by MineSafe Audit Engine
              </span>
              <span>All counts and CSV exports reflect actual SQLite database records.</span>
            </div>
            <div className="sm:text-right font-mono text-[11px]">
              <div>Models Used: {(report?.models_used || []).join(', ') || 'Pending'}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

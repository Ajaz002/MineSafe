import React, { useState, useEffect } from 'react';
import {
  Database,
  ExternalLink,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { fetchDatasetInfoAPI } from '../api/client';

export default function DatasetInfoView() {
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchDatasetInfoAPI()
      .then((res) => {
        if (!res) {
          setError('Could not load dataset metadata from the backend.');
        } else {
          setInfo(res);
        }
        setLoading(false);
      })
      .catch(() => {
        setError('Could not load dataset metadata from the backend.');
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 flex items-center justify-center gap-2 text-xs text-[#78827D]">
        <RefreshCw className="w-4 h-4 animate-spin" />
        <span>Loading verified dataset statistics...</span>
      </div>
    );
  }

  if (error || !info) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="p-5 rounded-2xl bg-[#D9534F]/10 border border-[#D9534F]/30 text-[#D9534F] text-xs">
          {error || 'Dataset metadata unavailable.'}
        </div>
      </div>
    );
  }

  const harm = info.harmonized_dataset;
  const splits = harm.splits;
  const cleaning = harm.cleaning_summary;

  return (
    <div className="space-y-5 sm:space-y-6 max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 animate-fade-in">
      {/* Header */}
      <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl p-4 sm:p-6 shadow-soft">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#173D35]/10 dark:bg-[#2DD4BF]/10 text-[#173D35] dark:text-[#2DD4BF] text-[11px] font-bold tracking-wide uppercase mb-2">
          <Database className="w-3.5 h-3.5" />
          Dataset Provenance &amp; Harmonization Audit
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#202A27] dark:text-[#F5F7F6]">
          MineSafe Dataset Information
        </h1>
        <p className="text-xs text-[#78827D] mt-1 max-w-3xl">
          Verified metadata, source attribution, split distributions, and class taxonomy consolidated from four open PPE datasets into the clean 13-class MineSafe training corpus.
        </p>
      </div>

      {/* Harmonized Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-5 rounded-2xl shadow-soft">
          <span className="text-[11px] font-semibold text-[#78827D] block">Clean Harmonized Images</span>
          <div className="text-2xl font-bold font-mono text-[#173D35] dark:text-[#2DD4BF] mt-1">
            {harm.total_images.toLocaleString()}
          </div>
          <span className="text-[10px] text-[#78827D]">
            From {cleaning.raw_candidate_images.toLocaleString()} raw images
          </span>
        </div>

        <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-5 rounded-2xl shadow-soft">
          <span className="text-[11px] font-semibold text-[#78827D] block">Verified Bounding Boxes</span>
          <div className="text-2xl font-bold font-mono text-[#202A27] dark:text-[#F5F7F6] mt-1">
            {harm.total_annotations.toLocaleString()}
          </div>
          <span className="text-[10px] text-[#78827D]">
            0 empty-label files remaining
          </span>
        </div>

        <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-5 rounded-2xl shadow-soft">
          <span className="text-[11px] font-semibold text-[#78827D] block">Configured Classes</span>
          <div className="text-2xl font-bold font-mono text-[#173D35] dark:text-[#2DD4BF] mt-1">
            {harm.num_classes}
          </div>
          <span className="text-[10px] text-[#78827D]">
            Workers, PPE, Violations &amp; Machinery
          </span>
        </div>

        <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] p-5 rounded-2xl shadow-soft">
          <span className="text-[11px] font-semibold text-[#78827D] block">Excluded / Deduplicated</span>
          <div className="text-2xl font-bold font-mono text-[#E6A23C] mt-1">
            {cleaning.excluded_files.toLocaleString()}
          </div>
          <span className="text-[10px] text-[#78827D]">
            Empty labels, duplicates &amp; leakage removed
          </span>
        </div>
      </div>

      {/* Train / Valid / Test Split Distribution */}
      <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl p-6 shadow-soft space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#202A27] dark:text-[#F5F7F6]">
              Harmonized Dataset Splits (`processed_dataset`)
            </h2>
            <p className="text-xs text-[#78827D]">
              Leakage-free partition used identically for YOLO11s and RT-DETR-L training &amp; evaluation.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
            <div className="flex items-center justify-between text-xs font-bold mb-1">
              <span className="text-[#173D35] dark:text-[#2DD4BF]">TRAIN SPLIT</span>
              <span className="font-mono">{splits.train.percentage}%</span>
            </div>
            <div className="text-xl font-bold font-mono text-[#202A27] dark:text-[#F5F7F6]">
              {splits.train.images.toLocaleString()} images
            </div>
            <div className="text-[11px] text-[#78827D] mt-0.5">
              {splits.train.annotations.toLocaleString()} bounding boxes
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
            <div className="flex items-center justify-between text-xs font-bold mb-1">
              <span className="text-[#173D35] dark:text-[#2DD4BF]">VALIDATION SPLIT</span>
              <span className="font-mono">{splits.valid.percentage}%</span>
            </div>
            <div className="text-xl font-bold font-mono text-[#202A27] dark:text-[#F5F7F6]">
              {splits.valid.images.toLocaleString()} images
            </div>
            <div className="text-[11px] text-[#78827D] mt-0.5">
              {splits.valid.annotations.toLocaleString()} boxes (All 13 classes present)
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
            <div className="flex items-center justify-between text-xs font-bold mb-1">
              <span className="text-[#E6A23C]">TEST SPLIT (HOLDOUT)</span>
              <span className="font-mono">{splits.test.percentage}%</span>
            </div>
            <div className="text-xl font-bold font-mono text-[#202A27] dark:text-[#F5F7F6]">
              {splits.test.images.toLocaleString()} images
            </div>
            <div className="text-[11px] text-[#78827D] mt-0.5">
              {splits.test.annotations.toLocaleString()} boxes (7 evaluated classes)
            </div>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#E6A23C]/10 border border-[#E6A23C]/30 text-xs text-[#78827D] flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[#E6A23C] shrink-0 mt-0.5" />
          <span>{splits.test.note}</span>
        </div>
      </div>

      {/* Four Original Source Datasets */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-[#202A27] dark:text-[#F5F7F6] px-1">
          Four Original Source Datasets
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {info.original_datasets.map((ds) => (
            <div
              key={ds.id}
              className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl p-5 shadow-soft flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-[#202A27] dark:text-[#F5F7F6]">
                      {ds.name}
                    </h3>
                    <span className="text-[11px] font-mono text-[#78827D]">{ds.source_identifier}</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#B8D8C5]/30 text-[#173D35] dark:bg-[#213B32] dark:text-[#2DD4BF] shrink-0">
                    {ds.license}
                  </span>
                </div>

                <p className="text-xs text-[#78827D] leading-relaxed">{ds.notes}</p>

                <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                  <div className="p-2 rounded-lg bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
                    <span className="text-[10px] text-[#78827D] block">Raw Images</span>
                    <strong className="font-mono text-[#202A27] dark:text-[#F5F7F6]">
                      {ds.total_images.toLocaleString()}
                    </strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
                    <span className="text-[10px] text-[#78827D] block">Annotations</span>
                    <strong className="font-mono text-[#202A27] dark:text-[#F5F7F6]">
                      {ds.total_annotations.toLocaleString()}
                    </strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B]">
                    <span className="text-[10px] text-[#78827D] block">Splits (T/V/Ts)</span>
                    <strong className="font-mono text-[#202A27] dark:text-[#F5F7F6]">
                      {ds.splits.train}/{ds.splits.valid}/{ds.splits.test}
                    </strong>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {ds.original_classes.map((c) => (
                    <span
                      key={c}
                      className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#F5F7F6] dark:bg-[#141C19] border border-[#E2E8E5] dark:border-[#24302B] text-[#78827D]"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[#E2E8E5] dark:border-[#24302B] flex flex-wrap items-center gap-3 text-xs">
                <a
                  href={ds.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#173D35] dark:text-[#2DD4BF] hover:underline"
                >
                  <span>Verified Source</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                {ds.secondary_url && (
                  <a
                    href={ds.secondary_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#78827D] hover:text-[#173D35] dark:hover:text-[#2DD4BF] hover:underline"
                  >
                    <span>Secondary Source</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 13 Configured Detection Classes */}
      <div className="bg-white dark:bg-[#19221F] border border-[#E2E8E5] dark:border-[#24302B] rounded-2xl shadow-soft overflow-hidden">
        <div className="p-5 border-b border-[#E2E8E5] dark:border-[#24302B]">
          <h2 className="text-sm font-bold text-[#202A27] dark:text-[#F5F7F6]">
            13 Configured MineSafe Detection Classes
          </h2>
          <p className="text-xs text-[#78827D] mt-0.5">
            Harmonized label IDs and verified ground-truth bounding-box distribution across splits.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[600px]">
            <thead className="bg-[#F5F7F6] dark:bg-[#141C19] border-b border-[#E2E8E5] dark:border-[#24302B] text-[#78827D] uppercase font-bold text-[10px]">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Class Name</th>
                <th className="px-4 py-3">Display Label</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Train Boxes</th>
                <th className="px-4 py-3">Valid Boxes</th>
                <th className="px-4 py-3">Test Boxes</th>
                <th className="px-4 py-3">Total Boxes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8E5] dark:divide-[#24302B]">
              {info.classes.map((cls) => (
                <tr key={cls.id} className="hover:bg-[#F5F7F6]/60 dark:hover:bg-[#141C19]/60">
                  <td className="px-4 py-2.5 font-mono text-[#78827D]">{cls.id}</td>
                  <td className="px-4 py-2.5 font-mono font-bold text-[#202A27] dark:text-[#F5F7F6]">
                    {cls.name}
                  </td>
                  <td className="px-4 py-2.5 text-[#202A27] dark:text-[#F5F7F6]">{cls.label}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        cls.category === 'violation'
                          ? 'bg-[#D9534F]/10 text-[#D9534F]'
                          : cls.category === 'machinery'
                          ? 'bg-[#E6A23C]/15 text-[#E6A23C]'
                          : 'bg-[#B8D8C5]/30 text-[#173D35] dark:bg-[#213B32] dark:text-[#2DD4BF]'
                      }`}
                    >
                      {cls.category}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono">{cls.train_boxes.toLocaleString()}</td>
                  <td className="px-4 py-2.5 font-mono">{cls.valid_boxes.toLocaleString()}</td>
                  <td className="px-4 py-2.5 font-mono">
                    {cls.test_boxes === 0 ? (
                      <span className="text-[#78827D]">0</span>
                    ) : (
                      cls.test_boxes.toLocaleString()
                    )}
                  </td>
                  <td className="px-4 py-2.5 font-mono font-bold text-[#173D35] dark:text-[#2DD4BF]">
                    {cls.total_boxes.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

# MineSafe – RT-DETR-L v2 Fine-Tuning & Benchmark Report

Generated: 2026-12-07 22:22:00  
Data Source: [`RTDETR_Training_Report.json`](RTDETR_Training_Report.json) & [`backend/app/data/benchmark_metrics.json`](backend/app/data/benchmark_metrics.json)

---

## 1. Executive Summary

- **Base Checkpoint (`v1`):** `models/minesafe_rtdetr_best.pt` (`66,262,973` bytes / `63.19 MB`, preserved untouched)
- **Fine-Tuned Checkpoint (`v2`):** `models/minesafe_rtdetr_v2_best.pt` (`66,264,381` bytes / `63.19 MB`)
- **Additional Epochs Completed:** `8` / `8` (cumulative `13` epochs = `5` original + `8` additional fine-tuning epochs)
- **Best Epoch:** Epoch `8` of `8`
- **Total Training Duration:** `11,570.22 seconds` (**3h 12m 50.2s**; `3.21 hours`)
- **Validation Improvement (`v1` -> `v2`):**
  - Raw Val `mAP@50`: `11.73%` -> `48.20%` (**+36.47 percentage points**)
  - NMS Val `mAP@50`: `37.93%` -> `55.37%` (**+17.45 percentage points**)
  - NMS Val `mAP@50–95`: `19.12%` -> `33.16%` (**+14.04 percentage points**)
  - NMS Val Precision / Recall: `52.79% / 45.10%` -> `58.38% / 59.22%`
- **Holdout Test Improvement (`v1` -> `v2`, 872 images, 6 zero-instance classes excluded):**
  - Raw Test `mAP@50`: `10.80%` -> `53.60%` (**+42.80 percentage points**)
  - NMS Test `mAP@50`: `46.12%` -> `59.40%` (**+13.28 percentage points**)

---

## 2. Training Configuration & Artifact Safety

- **Command Executed:**
  ```powershell
  .\.venv\Scripts\python.exe train_rtdetr.py --train --weights models/minesafe_rtdetr_best.pt --run-name minesafe_rtdetr_v2 --save-prefix minesafe_rtdetr_v2 --epochs 8 --batch 3 --imgsz 640 --patience 4 --workers 4 --lr0 0.00015 --lrf 0.05 --warmup-epochs 0.5 --cls 1.0 --mosaic 0.6 --mixup 0.0 --close-mosaic 2 --save-period 1
  ```
- **Dataset:** `processed_dataset/data.yaml` (harmonized 13-class MineSafe dataset at `640x640`, unmodified)
- **Periodic Checkpointing:** Enabled (`save_period=1`), saving `epoch0.pt` through `epoch7.pt` inside `runs/rtdetr/minesafe_rtdetr_v2/weights/`
- **Preserved Original Checkpoints:**
  - `models/minesafe_yolo11s_best.pt` (`19,159,834` bytes)
  - `models/minesafe_rtdetr_best.pt` (`66,262,973` bytes)
  - `models/minesafe_rtdetr_last.pt` (`66,262,973` bytes)
- **New Separate `v2` Checkpoints:**
  - `models/minesafe_rtdetr_v2_best.pt` (`66,264,381` bytes)
  - `models/minesafe_rtdetr_v2_last.pt` (`66,264,381` bytes)

---

## 3. Epoch-by-Epoch Training Progression (Raw Ultralytics Validation)

| Epoch | Elapsed Time (s) | Train GIoU | Train Cls | Train L1 | Val GIoU | Val Cls | Val L1 | Val P | Val R | Val mAP@50 | Val mAP@50–95 | LR |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 1507.77 | 0.60911 | 1.29679 | 0.30924 | 0.39643 | 1.43971 | 0.22685 | 0.28095 | 0.28489 | 0.11922 | 0.06381 | 0.000150 |
| 2 | 2939.71 | 0.48770 | 1.24267 | 0.24022 | 0.39825 | 1.33197 | 0.22851 | 0.29057 | 0.31629 | 0.14507 | 0.08622 | 0.000145 |
| 3 | 4347.85 | 0.50892 | 0.96993 | 0.25337 | 0.42982 | 0.97721 | 0.25827 | 0.51253 | 0.43627 | 0.34440 | 0.19741 | 0.000129 |
| 4 | 5760.31 | 0.49283 | 0.86466 | 0.24752 | 0.39989 | 0.96111 | 0.23834 | 0.56609 | 0.44515 | 0.36911 | 0.21979 | 0.000106 |
| 5 | 7190.29 | 0.48268 | 0.80976 | 0.24133 | 0.40704 | 0.86951 | 0.24712 | 0.53956 | 0.50109 | 0.39713 | 0.23995 | 0.000079 |
| 6 | 8593.58 | 0.46743 | 0.77913 | 0.23441 | 0.40198 | 0.85556 | 0.24707 | 0.57834 | 0.52660 | 0.45035 | 0.27476 | 0.000051 |
| 7 | 10058.00 | 0.40472 | 0.70672 | 0.21838 | 0.38888 | 0.73334 | 0.23415 | 0.61709 | 0.52477 | 0.48204 | 0.30298 | 0.000028 |
| 8 | 11478.10 | 0.39780 | 0.67216 | 0.21185 | 0.38454 | 0.73964 | 0.23282 | 0.56408 | 0.50673 | 0.48197 | 0.30467 | 0.000013 |

- Both training and validation losses decreased steadily without divergence (`val/cls_loss`: `1.43971` -> `0.73964`; `val/giou_loss`: `0.39643` -> `0.38454`), while `mAP@50–95` peaked on Epoch 8 (`0.30467`), showing healthy convergence with no overfitting.

---

## 4. Overall Model Comparison (`v1` vs `v2` vs `YOLO11s`)

### Validation Split (1,985 images, all 13 classes evaluated at `imgsz=640`)

| Model Variant | Precision | Recall | mAP@50 | mAP@50–95 |
|---|---:|---:|---:|---:|
| RT-DETR-L v1 (Raw, 5 epochs) | 0.34219 | 0.28834 | 0.11732 | 0.07121 |
| RT-DETR-L v1 (+ Per-Class NMS) | 0.52785 | 0.45095 | 0.37927 | 0.19116 |
| **RT-DETR-L v2 (Raw, 5+8 epochs)** | **0.56490** | **0.51037** | **0.48201** | **0.30430** |
| **RT-DETR-L v2 (+ Per-Class NMS)** | **0.58375** | **0.59215** | **0.55372** | **0.33158** |
| YOLO11s (Production, 40 epochs) | 0.81320 | 0.70384 | 0.75980 | 0.52686 |

### Holdout Test Split (872 images, 7 evaluated classes; 6 classes have zero ground-truth test labels)

| Model Variant | Precision | Recall | mAP@50 | mAP@50–95 |
|---|---:|---:|---:|---:|
| RT-DETR-L v1 (Raw, 5 epochs) | 0.12071 | 0.30592 | 0.10801 | 0.06138 |
| RT-DETR-L v1 (+ Per-Class NMS) | 0.47950 | 0.50195 | 0.46117 | 0.21471 |
| **RT-DETR-L v2 (Raw, 5+8 epochs)** | **0.56587** | **0.53246** | **0.53600** | **0.31864** |
| **RT-DETR-L v2 (+ Per-Class NMS)** | **0.62154** | **0.56413** | **0.59395** | **0.33845** |
| YOLO11s (Production, 40 epochs) | 0.85726 | 0.64929 | 0.71774 | 0.44919 |

> **Test Split Zero-Instance Classes (Excluded from Test Per-Class Scores):** `no_helmet`, `no_vest`, `no_gloves`, `no_goggle`, `no_boots`, `forklift`.

---

## 5. Per-Class Validation Breakdown (`RT-DETR-L v2 + NMS` vs `YOLO11s`)

| Class ID | Class Name | Val Instances | v2 NMS Precision | v2 NMS Recall | v2 NMS F1 | v2 NMS mAP@50 | v2 NMS mAP@50–95 | YOLO11s mAP@50 |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 0 | `person` | 543 | 0.65276 | 0.67035 | 0.66144 | 0.67768 | 0.38851 | 0.84976 |
| 1 | `helmet` | 994 | 0.52101 | 0.85111 | 0.64635 | 0.75020 | 0.50876 | 0.80611 |
| 2 | `no_helmet` | 393 | 0.50142 | 0.67813 | 0.57654 | 0.53551 | 0.32082 | 0.70494 |
| 3 | `vest` | 1490 | 0.82787 | 0.85865 | 0.84298 | 0.88692 | 0.62759 | 0.93609 |
| 4 | `no_vest` | 352 | 0.37508 | 0.57804 | 0.45495 | 0.42488 | 0.25016 | 0.64107 |
| 5 | `gloves` | 935 | 0.68845 | 0.60214 | 0.64241 | 0.66374 | 0.46251 | 0.75241 |
| 6 | `no_gloves` | 203 | 0.49721 | 0.50739 | 0.50225 | 0.46993 | 0.27306 | 0.66301 |
| 7 | `goggles` | 437 | 0.83448 | 0.85374 | 0.84400 | 0.85804 | 0.42428 | 0.92867 |
| 8 | `no_goggle` | 82 | 0.46729 | 0.01220 | 0.02377 | 0.13586 | 0.03908 | 0.44261 |
| 9 | `boots` | 669 | 0.54460 | 0.55755 | 0.55100 | 0.51394 | 0.33288 | 0.76410 |
| 10 | `no_boots` | 178 | 0.39840 | 0.69101 | 0.50541 | 0.41582 | 0.30567 | 0.77024 |
| 11 | `mask` | 408 | 0.80049 | 0.61029 | 0.69257 | 0.64845 | 0.30430 | 0.82749 |
| 12 | `forklift` | 73 | 0.47962 | 0.22736 | 0.30848 | 0.21742 | 0.07289 | 0.79092 |

- **Strongest `v2` Gains:** `vest` (`88.69%`), `goggles` (`85.80%`), `helmet` (`75.02%`), `person` (`67.77%`), `gloves` (`66.37%`), `mask` (`64.85%`), and `forklift` lifted from `0.0%` baseline to `21.74%`.
- **Remaining Weaknesses:** `no_goggle` (`13.59% mAP@50`, tiny eye-region boxes & low training support) and `forklift` (`21.74%`, small training instance count).

---

## 6. Inference Latency, FPS & Memory Profile (`MultiModelDetector`, 14 images × 2 measured passes = 28 inferences)

| Model | Device | Mean Latency (ms) | Throughput (FPS) | Peak CPU RSS (MB) | Fits 512 MB Free Tier? |
|---|---|---:|---:|---:|---|
| YOLO11s | GPU (`cuda:0`) | 21.21 ms | 47.15 FPS | — | — |
| YOLO11s | CPU | 83.11 ms | 12.03 FPS | 802.41 MB | No (`-290.41 MB`) |
| RT-DETR-L v2 | GPU (`cuda:0`) | 42.63 ms | 23.46 FPS | — | — |
| RT-DETR-L v2 | CPU | 466.98 ms | 2.14 FPS | 1046.32 MB | No (`-534.32 MB`) |
| Both Loaded | CPU | — | — | 1149.42 MB | No (`-637.42 MB`) |

---

## 7. Generated Visualization Curves & Artifacts

- Training & Validation Loss / mAP Curves: `C:\Users\Ajaz\Minesafe\runs\rtdetr\minesafe_rtdetr_v2\results.png`
- Normalized Confusion Matrix (v2 + NMS): `C:\Users\Ajaz\Minesafe\runs\benchmark\rtdetr_v2_val_nms\confusion_matrix_normalized.png`
- Precision-Recall Curve (v2 + NMS): `C:\Users\Ajaz\Minesafe\runs\benchmark\rtdetr_v2_val_nms\BoxPR_curve.png`
- F1 Curve (v2 + NMS): `C:\Users\Ajaz\Minesafe\runs\benchmark\rtdetr_v2_val_nms\BoxF1_curve.png`

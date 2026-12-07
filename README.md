# MineSafe — Dual-Model PPE Detection & Industrial Safety Compliance Platform

> **Prototype Decision-Support System:** MineSafe is an academic and engineering computer vision prototype designed to assist safety supervisors with Personal Protective Equipment (PPE) monitoring and hazard awareness. It is **not** a certified OSHA or MSHA regulatory compliance instrument and should not be used as the sole basis for life-safety enforcement decisions.

[![Python](https://img.shields.io/badge/Python-3.10--3.12-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110%2B-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![PyTorch](https://img.shields.io/badge/PyTorch-2.x-EE4C2C?logo=pytorch&logoColor=white)](https://pytorch.org/)
[![Ultralytics](https://img.shields.io/badge/Ultralytics-YOLO11s%20%7C%20RT--DETR--L-111F68)](https://github.com/ultralytics/ultralytics)
[![React](https://img.shields.io/badge/React-19.3-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8.3-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

---

## 1. Project Overview & Problem Statement

Mining sites, rail yards, and heavy construction zones experience severe preventable injuries when workers operate without hard hats, high-visibility vests, eye protection, gloves, or protective footwear, or enter close proximity to moving machinery such as forklifts. Manual CCTV monitoring across active work zones is fatiguing, inconsistent, and reactive.

**MineSafe** addresses this problem with a full-stack, dual-architecture computer vision platform that evaluates photographic evidence, uploaded video streams, and live webcam feeds against configurable site PPE rules. Users can seamlessly switch between a fast CNN detector (**YOLO11s**, default) and a fine-tuned Vision Transformer detector (**RT-DETR-L v2**) while logging structured compliance audits, PPE trends, and downloadable CSV/JSON reports.

---

## 2. Key Features

* **Dual-Model Vision Engine (Selectable Live):** Switch between **YOLO11s** (default CNN, highest throughput & accuracy) and **RT-DETR-L v2** (transformer detector with per-class NMS deduplication) across image, video, and live webcam pipelines.
* **13-Class PPE & Machinery Ontology:** Simultaneously detects workers (`person`), compliant gear (`helmet`, `vest`, `gloves`, `goggles`, `boots`, `mask`), explicit violations (`no_helmet`, `no_vest`, `no_gloves`, `no_goggle`, `no_boots`), and heavy equipment (`forklift`).
* **Smart Context-Aware Compliance Matrix:**
  * Associates PPE items to individual worker bounding boxes using containment/IoU checks and configurable global site PPE policies.
  * **Cropped-Frame Footwear Guard:** Automatically skips missing-boots penalties when a worker bounding box is cropped at the lower frame edge (`y2 >= 92%` of frame height) or framed as a waist-up torso shot (`height / width < 1.15`), eliminating false alerts during laptop webcam or close-up inspections while still flagging explicit `no_boots` detections.
  * **Zero-Worker Integrity:** Reports `N/A` when zero workers and zero violations exist, while correctly flagging `0.0% NON-COMPLIANT` if direct PPE violations occur without full-body boxes.
  * **Forklift Proximity Hazard Detection:** Monitors Euclidean distance between worker and machinery bounding boxes.
* **Dual Video Inspection Modes:** Run full-batch frame-strided video audits exported as browser-playable H.264 MP4 evidence, or perform real-time interactive frame scanning while switching models mid-playback.
* **SQLite Persistence & Executive Reporting:** Persists runtime thresholds (`confidence_threshold`, `iou_threshold`), audio/turnstile flags, mandatory PPE toggles, detection events, and incident logs in SQLite with model-filterable analytics and CSV/JSON export.
* **Responsive Industrial Dashboard:** Built for mobile (`390px+`), tablet, laptop, and desktop viewports with persistent Light/Dark themes.

---

## 3. Supported Detection Models

| Model | Architecture | Training Schedule | Active Checkpoint | Checkpoint Size | Role in MineSafe |
| :--- | :--- | :--- | :--- | ---: | :--- |
| **YOLO11s** | CNN (`C3k2` + `C2PSA`, `9.42M` params, `21.4` GFLOPs) | 40 epochs (`batch=16`) | [`models/minesafe_yolo11s_best.pt`](models/minesafe_yolo11s_best.pt) | `18.27 MB` (`19,159,834` B) | **Default engine** — highest overall mAP, lowest latency, smallest RAM footprint |
| **RT-DETR-L v2** | Vision Transformer (`HGNetv2` + `AIFI` + Transformer Decoder, `32.83M` params, `109.9` GFLOPs) | `5` v1 baseline + `8` v2 fine-tuning epochs (`batch=3`, `imgsz=640`, `AdamW`) | [`models/minesafe_rtdetr_v2_best.pt`](models/minesafe_rtdetr_v2_best.pt) | `63.19 MB` (`66,264,381` B) | **Secondary transformer engine** — evaluated & served with per-class NMS deduplication |

> The original 5-epoch baseline weight ([`models/minesafe_rtdetr_best.pt`](models/minesafe_rtdetr_best.pt), `63.19 MB`) is also preserved in [`models/`](models/) for reproducibility and comparison against `v2`.

---

## 4. 13-Class PPE Taxonomy & Harmonized Dataset

Both models were trained and evaluated on the identical cleaned **11,684-image / 37,415-annotation** dataset (`train: 8,827` | `val: 1,985` | `test: 872`) consolidated from four public sources (*Ultralytics Construction-PPE*, *Roboflow 20250731-ppe2286y*, *Atharion PPE Detection v1.0-public*, and *tanish-y7iqo PPE Detection v3*).

| Class ID | Class Name | Role / Category | Train Boxes | Val Boxes | Test Boxes |
| :---: | :--- | :--- | ---: | ---: | ---: |
| `0` | `person` | Worker anchor | `2,100` | `543` | `92` |
| `1` | `helmet` | Compliant — Head protection | `5,225` | `994` | `653` |
| `2` | `no_helmet` | Violation — Missing helmet | `1,594` | `393` | `0` *(absent in test)* |
| `3` | `vest` | Compliant — Hi-vis torso gear | `5,723` | `1,490` | `472` |
| `4` | `no_vest` | Violation — Missing hi-vis vest | `1,273` | `352` | `0` *(absent in test)* |
| `5` | `gloves` | Compliant — Hand protection | `3,363` | `935` | `296` |
| `6` | `no_gloves` | Violation — Bare hands | `839` | `203` | `0` *(absent in test)* |
| `7` | `goggles` | Compliant — Eye protection | `1,606` | `437` | `139` |
| `8` | `no_goggle` | Violation — Missing eye gear | `265` | `82` | `0` *(absent in test)* |
| `9` | `boots` | Compliant — Steel-toe footwear | `3,631` | `669` | `190` |
| `10` | `no_boots` | Violation — Missing boots | `569` | `178` | `0` *(absent in test)* |
| `11` | `mask` | Compliant — Dust / respirator mask | `2,267` | `408` | `86` |
| `12` | `forklift` | Heavy machinery hazard | `275` | `73` | `0` *(absent in test)* |

---

## 5. System Architecture

```mermaid
flowchart LR
    UI["React 19 + Vite UI\n(Image / Video / Webcam / Analytics)"] -->|Multipart / JSON over HTTP| API["FastAPI Gateway\n(/api/detect, /api/settings, /api/system)"]
    API -->|"model = 'yolo11s' | 'rtdetr'"| DET["MultiModelDetector\n(Lazy Single-Model Loader + Per-Class NMS)"]
    DET --> YOLO["YOLO11s\nminesafe_yolo11s_best.pt"]
    DET --> RTDETR["RT-DETR-L v2\nminesafe_rtdetr_v2_best.pt"]
    YOLO --> COMP["Compliance & Hazard Engine\n(Worker Containment, Cropped-Feet Guard, Proximity)"]
    RTDETR --> COMP
    API <-->|"Runtime Thresholds & Mandatory PPE"| DB[("SQLite Database\nminesafe.db")]
    COMP -->|"DetectionEvents, IncidentLogs & H.264 Media"| DB
    COMP --> UI
```

---

## 6. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Deep Learning & CV** | Python `3.10–3.12`, PyTorch, Torchvision, Ultralytics (`YOLO11s` & `RT-DETR-L`), OpenCV, Pillow, NumPy |
| **Backend API** | FastAPI, Uvicorn, Pydantic v2, SQLAlchemy 2, SQLite, `imageio-ffmpeg` (H.264 video transcoding) |
| **Frontend UI** | React `19.3`, Vite `8.3`, Tailwind CSS `v4`, Recharts `3.10`, Lucide React, WebRTC `getUserMedia` |
| **Tooling & QA** | `oxlint`, Playwright / Chrome DevTools Protocol (CDP), `psutil` memory profiler |

---

## 7. Project Folder Structure

```text
Minesafe/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   ├── analytics.py           # Aggregate KPIs & model-filtered metrics
│   │   │   ├── cameras.py             # Simulated camera feed telemetry
│   │   │   ├── detect.py              # /image, /video, /frame, /webcam/session endpoints
│   │   │   ├── history.py             # Paginated detection event logs
│   │   │   ├── reports.py             # Executive summary & CSV/JSON export
│   │   │   ├── settings.py            # SQLite-backed thresholds & mandatory PPE settings
│   │   │   └── system.py              # Health, model catalog, warmup, benchmark & dataset APIs
│   │   ├── data/
│   │   │   ├── benchmark_metrics.json # Verified validation/test metrics, latency & RAM profiles
│   │   │   └── dataset_info.json      # Four-dataset provenance & class distribution metadata
│   │   ├── compliance.py              # Worker-PPE association, cropped-feet & machinery logic
│   │   ├── config.py                  # Dual-model registry & class mappings
│   │   ├── database.py                # SQLAlchemy SQLite session setup
│   │   ├── detector.py                # MultiModelDetector (YOLO11s + RT-DETR-L v2 + NMS)
│   │   ├── main.py                    # FastAPI app initialization & static mounts
│   │   └── models_db.py               # ORM tables (DetectionEvent, IncidentLog, SystemSetting)
│   ├── annotated/.gitkeep             # Generated annotated media directory (ignored)
│   ├── uploads/.gitkeep               # Uploaded inspection media directory (ignored)
│   └── requirements.txt               # Backend dependencies
├── docs/
│   └── screenshots/                   # Verified local application screenshots
├── frontend/
│   ├── public/samples/                # Curated sample images & H.264 demo videos
│   ├── src/
│   │   ├── api/client.js              # API client & media URL resolution
│   │   ├── components/                # Detection views, Dashboard, ModelComparison, DatasetInfo, Settings
│   │   ├── data/mockData.js           # Demo preset metadata & PPE class metadata
│   │   └── App.jsx                    # Navigation shell & Light/Dark theme persistence
│   ├── package.json
│   ├── vercel.json                    # Vercel SPA rewrite configuration
│   └── vite.config.js                 # Dev proxy (/api & /static -> 127.0.0.1:8000)
├── models/
│   ├── minesafe_yolo11s_best.pt       # Production YOLO11s checkpoint (18.27 MB)
│   ├── minesafe_rtdetr_best.pt        # Preserved RT-DETR-L v1 baseline checkpoint (63.19 MB)
│   └── minesafe_rtdetr_v2_best.pt     # Active fine-tuned RT-DETR-L v2 checkpoint (63.19 MB)
├── Dockerfile                         # Container specification
├── render.yaml                        # Render service manifest
├── railway.json                       # Railway service manifest
├── evaluate_models.py                 # Fair val/test/FPS/RAM benchmark suite
├── train.py                           # YOLO11s training script
├── train_rtdetr.py                    # RT-DETR-L training & fine-tuning script
├── RTDETR_Training_Report.md          # Complete v1 vs v2 vs YOLO11s evaluation report
├── RTDETR_Training_Report.json        # Machine-readable evaluation & epoch history
└── DEPLOYMENT_AND_HOSTING_GUIDE.md    # Dual-model >512 MB RAM hosting guide
```

---

## 8. Installation & Local Setup

### Prerequisites
* Python `3.10`, `3.11`, or `3.12`
* Node.js `18+` and `npm`
* Git
* *(Optional)* NVIDIA CUDA GPU for real-time acceleration (CPU execution is supported automatically if CUDA is unavailable)

### Clone & Python Environment
```bash
git clone https://github.com/Ajaz002/MineSafe.git
cd MineSafe

python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# Linux / macOS:
# source .venv/bin/activate

pip install --upgrade pip
pip install -r requirements.txt
```

### Frontend Dependencies
```bash
cd frontend
npm install
```

---

## 9. Starting Backend & Frontend Locally

Run the **Backend** from the repository root (`MineSafe/`):
```bash
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```
* Swagger API Docs: `http://127.0.0.1:8000/docs`
* System Health: `http://127.0.0.1:8000/api/system/health`

In a separate terminal, run the **Frontend** from `frontend/`:
```bash
cd frontend
npm run dev -- --host 127.0.0.1 --port 5173
```
* Application URL: `http://127.0.0.1:5173/` (Vite automatically proxies `/api/*` and `/static/*` to `http://127.0.0.1:8000`).

> For independent cloud, Docker, environment variable, and database persistence setup, see [`DEPLOYMENT.md`](DEPLOYMENT.md).

---

## 10. Model Weights & Configuration Explained

* **Model Selection (`backend/app/config.py` & `detector.py`):** `MultiModelDetector` loads one active model into memory at a time and unloads the previous model before switching (`gc.collect()` + `torch.cuda.empty_cache()`) to minimize RAM/VRAM spikes.
* **RT-DETR-L Resolution Order:** `config.py` resolves `models/minesafe_rtdetr_v2_best.pt` first, falling back to `runs/rtdetr/minesafe_rtdetr_v2/weights/best.pt` or the preserved 5-epoch baseline `models/minesafe_rtdetr_best.pt`.
* **GitHub File Size Compliance:** All three tracked `.pt` checkpoints (`18.27 MB`, `63.19 MB`, `63.19 MB`) sit below GitHub's `100 MB` per-file hard limit without requiring Git LFS. Pretrained base weights (`rtdetr-l.pt`, `yolo11s.pt`, `yolo11n.pt`) and intermediate `*_last.pt` checkpoints remain excluded via `.gitignore`.
* **Runtime Settings (`backend/app/api/settings.py`):** Confidence threshold (default `0.35`), IoU/NMS threshold (default `0.45`), audio alarm, turnstile lock, and mandatory PPE toggles (`helmet`, `vest`, `boots` enabled by default; `gloves`, `goggles`, `mask` optional) persist in SQLite (`system_settings`).

---

## 11. Using Image, Video & Live Webcam Detection

1. **AI Image Detection:** Choose **YOLO11s** or **RT-DETR-L**, upload any JPEG/PNG/HEIC site photo or pick one of the 6 bundled construction scenes, tune confidence/IoU thresholds, and inspect bounding boxes alongside worker-level gear checklists and downloadable JSON/image evidence.
2. **Video Detection:** Upload a surveillance video or select one of the 2 H.264 sample clips (*Multi-Crew Rail Trackwork* or *PPE Construction Rigging*):
   * **Batch Audit (`/api/detect/video`):** Processes sampled frames, flags timestamped violation clips, and renders an H.264 annotated MP4.
   * **Live Interactive Video Scan:** Evaluates real-time decoded video frames over `/api/detect/frame` and lets you switch between YOLO11s and RT-DETR-L while the video plays.
3. **Live Webcam Detection:** Grants camera access, streams snapshots to `/api/detect/frame`, applies the waist-up cropped-feet guard automatically, supports live model switching, and saves completed monitoring sessions (`WBC-*`) into SQLite history.

---

## 12. Model Comparison & Verified Benchmarks

All accuracy metrics were measured identically at `imgsz=640` via [`evaluate_models.py`](evaluate_models.py) and stored verbatim in [`RTDETR_Training_Report.json`](RTDETR_Training_Report.json) and [`backend/app/data/benchmark_metrics.json`](backend/app/data/benchmark_metrics.json).

### Accuracy Summary (Validation `1,985` imgs & Holdout Test `872` imgs)

| Model Variant | Val Precision | Val Recall | Val mAP@50 | Val mAP@50–95 | Test mAP@50 | Test mAP@50–95 |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| RT-DETR-L v1 (Raw, 5 epochs) | `34.22%` | `28.83%` | `11.73%` | `7.12%` | `10.80%` | `6.14%` |
| RT-DETR-L v1 (+ Per-Class NMS) | `52.79%` | `45.10%` | `37.93%` | `19.12%` | `46.12%` | `21.47%` |
| **RT-DETR-L v2 (Raw, 5+8 epochs)** | **`56.49%`** | **`51.04%`** | **`48.20%`** | **`30.43%`** | **`53.60%`** | **`31.86%`** |
| **RT-DETR-L v2 (+ Per-Class NMS)** | **`58.38%`** | **`59.22%`** | **`55.37%`** | **`33.16%`** | **`59.40%`** | **`33.85%`** |
| **YOLO11s (Production, 40 epochs)** | **`81.32%`** | **`70.38%`** | **`75.98%`** | **`52.69%`** | **`71.77%`** | **`44.92%`** |

### Latency, Throughput & CPU Memory Footprint
Measured using `MultiModelDetector` at `imgsz=640`, `conf=0.35`, `iou=0.45` (`14` test images × `2` measured passes = `28` inferences):

| Model | GPU Latency / FPS (`RTX 4050 Laptop`) | CPU Latency / FPS | Peak CPU RSS | Fits `512 MB` Free Host? |
| :--- | ---: | ---: | ---: | :---: |
| **YOLO11s** | `21.21 ms` (`47.15 FPS`) | `83.11 ms` (`12.03 FPS`) | `802.41 MB` | No (`-290.41 MB`) |
| **RT-DETR-L v2** | `42.63 ms` (`23.46 FPS`) | `466.98 ms` (`2.14 FPS`) | `1046.32 MB` | No (`-534.32 MB`) |

> See [`RTDETR_Training_Report.md`](RTDETR_Training_Report.md) for the full 8-epoch loss progression and all 13 per-class Precision, Recall, F1, and mAP tables.

---

## 13. Application Screenshots

Captured directly from the local running MineSafe application (`http://127.0.0.1:5173`):

| Overview Dashboard | RT-DETR-L v2 Image Detection |
| :---: | :---: |
| ![Overview Dashboard](docs/screenshots/dashboard.png) | ![RT-DETR-L v2 Image Detection](docs/screenshots/image-detection-rtdetr.png) |

| Model Comparison (YOLO11s vs RT-DETR-L v2) | Dataset Information & Class Distribution |
| :---: | :---: |
| ![Model Comparison](docs/screenshots/model-comparison.png) | ![Dataset Information](docs/screenshots/dataset-info.png) |

---

## 14. Testing & Verification Details

After the final code edits, the following checks passed locally (`0` errors):
* **Backend Syntax Compilation:** `.\.venv\Scripts\python.exe -m py_compile` across all `backend/app/` modules (`exit 0`).
* **Frontend Lint & Bundle Build:** `cd frontend && npm run lint && npm run build` (`oxlint`: `0` errors; `vite build`: `839.34 kB` bundle in `1.79s`).
* **Compliance & Settings Unit Suite:** Verified cropped-torso footwear exemptions, explicit `no_boots` flagging, and SQLite settings persistence (`ALL CPU COMPLIANCE & SETTINGS UNIT TESTS PASSED!`).
* **End-to-End API & Media Pipeline (`e2e_verify.py` & `verify_settings_and_v2_live.py`):** Verified all 6 sample images, `/api/detect/frame`, `/api/detect/video`, `/api/webcam/session`, `/api/analytics/summary`, `/api/reports/summary`, `/api/reports/export/csv`, `/api/history`, `/api/settings` persistence round-trip, and live `minesafe_rtdetr_v2_best.pt` loading across both models.
* **Browser Responsive & Interactive Audit (`verify_all_fixes.mjs` & `ui_responsive_audit.mjs`):** Verified `0` horizontal overflow across `Mobile (390×844)`, `Tablet (768×1024)`, `Laptop (1366×768)`, and `Desktop (1920×1080)` across all 10 views + Landing Page, both H.264 demo videos, live RT-DETR-L ↔ YOLO11s switching, and webcam session lifecycle (`0` console errors, `0` page errors, `0` failed requests; webcam flow exercised Chromium's virtual media device).

---

## 15. Known Limitations

1. **Free-Tier Cloud Memory Constraint:** Isolated CPU profiling shows FastAPI + PyTorch + `RT-DETR-L` peaks at `1046.32 MB` RSS (and `802.41 MB` for `YOLO11s`). The `512 MB` Render Free tier cannot execute dual-model `RT-DETR-L` inference without hitting Out-of-Memory (`OOM`). See [`DEPLOYMENT.md`](DEPLOYMENT.md) and [`DEPLOYMENT_AND_HOSTING_GUIDE.md`](DEPLOYMENT_AND_HOSTING_GUIDE.md) for `>= 2 GB RAM` container deployment guidance.
2. **Holdout Test Split Coverage:** Six violation/machinery classes (`no_helmet`, `no_vest`, `no_gloves`, `no_goggle`, `no_boots`, `forklift`) have `0` ground-truth boxes in the `872`-image holdout test split because two source datasets lacked violation labels in their test folders. All 13 classes are evaluated in the `1,985`-image Validation split.
3. **Small / Rare Classes in RT-DETR-L v2:** Despite a `+17.45` mAP@50 boost over `v1` (`37.93%` → `55.37%`), rare/tiny classes (`no_goggle` at `13.59%`, `forklift` at `21.74%`) remain constrained by low training sample counts (`265` and `275` training boxes).
4. **Hardware Integration:** Dashboard audio sirens and turnstile lock statuses are software compliance indicators; physical gate actuation requires external industrial relay integration (e.g., Modbus/MQTT).

---

## 16. Credits

* **Developer:** **Ajaz**
* **GitHub:** [@Ajaz002](https://github.com/Ajaz002)
* **Email:** [ajaz90450@gmail.com](mailto:ajaz90450@gmail.com)

---

## 17. License

This project is released under the [MIT License](LICENSE).

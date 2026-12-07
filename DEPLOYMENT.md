# MineSafe – Deployment & Operations Guide

> **Branch:** `minesafe-v2`  
> **Repository:** `https://github.com/Ajaz002/MineSafe.git`  
> **Scope:** Independent end-to-end deployment instructions for serving the MineSafe FastAPI dual-model backend (**YOLO11s** + **RT-DETR-L v2**) and React/Vite frontend without access to the original developer's local machine.

---

## 1. Prerequisites

| Component | Requirement | Notes |
| :--- | :--- | :--- |
| **Git** | `>= 2.30` | Needed to clone `minesafe-v2` cleanly with all three `.pt` weights (`< 100 MB` each; no Git LFS required) |
| **Python** | `3.10`, `3.11`, or `3.12` | Tested with Python `3.11` (Docker) and `3.14` locally; `3.11` is recommended for broadest PyTorch wheel compatibility |
| **Node.js & npm** | Node `18+` (tested on `24.x`), npm `9+` | Required for frontend lint, Vite dev server, and production static bundle build |
| **FFmpeg** | System `ffmpeg` binary (and/or Python `imageio-ffmpeg>=0.5.1`) | Required for encoding annotated detection videos into browser-playable H.264 MP4 |
| **Memory (RAM)** | **`>= 2 GB RAM`** minimum for dual-model hosting | FastAPI + PyTorch base uses `~559.5 MB` RSS; `YOLO11s` peaks at `802.41 MB` RSS; `RT-DETR-L v2` peaks at `1,046.32 MB` RSS. `512 MB` free tiers will OOM when loading `RT-DETR-L v2` |
| **Compute (CPU/GPU)** | Multi-core x86_64/ARM64 CPU or NVIDIA CUDA GPU | CPU execution works automatically; CUDA GPU accelerates inference (~21 ms YOLO11s / ~43 ms RT-DETR-L v2 on RTX 4050) |
| **Docker (Optional)** | Docker Engine `24+` | Required only for containerized builds using `./Dockerfile` |

---

## 2. Repository Setup

Clone only the `minesafe-v2` branch (no datasets, runs, or local SQLite database files are stored in Git):

```bash
git clone --branch minesafe-v2 https://github.com/Ajaz002/MineSafe.git
cd MineSafe
```

Verify the three tracked model checkpoints are present and non-empty:

```bash
ls -lh models/
# Expected files:
#   models/minesafe_yolo11s_best.pt   (~18.27 MB / 19,159,834 bytes)
#   models/minesafe_rtdetr_v2_best.pt (~63.19 MB / 66,264,381 bytes)
#   models/minesafe_rtdetr_best.pt    (~63.19 MB / 66,262,973 bytes)
```

Create your local environment files from the templates:

```bash
cp .env.example .env
cp frontend/.env.example frontend/.env
```

---

## 3. Backend Installation & Startup

Run from the repository root (`MineSafe/`):

```bash
python -m venv .venv

# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# Linux / macOS:
# source .venv/bin/activate

pip install --upgrade pip
```

### Option A: CPU-Only Install (Recommended for Cloud Containers / Non-GPU Servers)
```bash
pip install --no-cache-dir torch torchvision --index-url https://download.pytorch.org/whl/cpu
pip install -r backend/requirements.txt
```

### Option B: Standard / CUDA GPU Install
```bash
pip install -r requirements.txt
```

### Start the FastAPI Server
Both entrypoints expose the same FastAPI instance:

```bash
# Standard entrypoint:
uvicorn backend.app.main:app --host 0.0.0.0 --port 8000

# Alternate root entrypoint (`main:app`):
# uvicorn main:app --host 0.0.0.0 --port 8000
```

* Swagger UI: `http://127.0.0.1:8000/docs`
* OpenAPI JSON: `http://127.0.0.1:8000/openapi.json`

---

## 4. Frontend Installation & Build

Run from `frontend/`:

```bash
cd frontend
npm install
npm run lint
npm run build
```

* **Output:** Static production assets in `frontend/dist/` (`index.html` + hashed JS/CSS chunks).
* **Local Development Mode:**
  ```bash
  npm run dev -- --host 127.0.0.1 --port 5173
  ```
  [`frontend/vite.config.js`](frontend/vite.config.js) proxies `/api/*` and `/static/*` automatically to `http://127.0.0.1:8000`, so `VITE_API_URL` should remain blank locally.
* **Deploying Frontend to Vercel / Netlify / Cloudflare Pages:**
  1. Set **Root Directory** to `frontend`.
  2. Set **Build Command** to `npm run build` and **Output Directory** to `dist`.
  3. Set environment variable `VITE_API_URL=https://<your-deployed-backend-domain>` (no trailing slash).
  4. **Important note on [`frontend/vercel.json`](frontend/vercel.json):** On `minesafe-v2`, `frontend/vercel.json` includes `"git": { "deploymentEnabled": { "minesafe-v2": false } }` to protect the original developer's production repo from unintended preview builds. If you deploy a fork or your own Vercel project directly from a branch, update or remove the `git.deploymentEnabled` block while preserving the SPA `rewrites` rule:
     ```json
     {
       "rewrites": [
         {
           "source": "/(.*)",
           "destination": "/index.html"
         }
       ]
     }
     ```

---

## 5. Docker Deployment Instructions

The root [`Dockerfile`](Dockerfile) builds a self-contained CPU-optimized Python 3.11 image containing `ffmpeg`, system OpenCV shared libraries, FastAPI, PyTorch CPU wheels, `main.py`, `backend/`, and all three `.pt` checkpoints. [` .dockerignore`](.dockerignore) prevents datasets, virtualenvs, local databases, temporary uploads, and frontend `node_modules` from entering the image.

### Build & Run Locally (With Persistent Database Volume)

```bash
# Build image (~1.5–2 GB compressed layers due to PyTorch + model checkpoints)
docker build -t minesafe-backend:v2 .

# Run container with persistent SQLite volume at /app/data
docker run -d \
  --name minesafe-api \
  -p 8000:8000 \
  -v minesafe_data:/app/data \
  -e PORT=8000 \
  -e CORS_ORIGIN="*" \
  -e MINESAFE_DEVICE=cpu \
  -e MINESAFE_DISABLE_RTDETR=false \
  -e DATABASE_URL="sqlite:////app/data/minesafe.db" \
  minesafe-backend:v2
```

### Container Host Sizing Notes
* Allocate **at least `2 GB RAM` (`1–2 vCPU`)** on your target container host (e.g., **Azure Container Apps / Azure B2s VM**, **Hetzner Cloud CX23**, **DigitalOcean 2 GB Droplet**, **ClawCloud Run 2 GB**, **Google Cloud Run 2 GB**, or **Render Standard `1c-2g`**).
* `render.yaml` (`plan: free`, `512 MB RAM`) and `railway.json` remain in the repo for reference; see [`DEPLOYMENT_AND_HOSTING_GUIDE.md`](DEPLOYMENT_AND_HOSTING_GUIDE.md) for host-by-host comparisons.

---

## 6. Model Configuration & Inference Preservation

Configured in [`backend/app/config.py`](backend/app/config.py) and executed by [`backend/app/detector.py`](backend/app/detector.py):

| Model Key | Active Checkpoint Path | Size | Resolution / Inference Behavior |
| :--- | :--- | ---: | :--- |
| `yolo11s` *(default)* | `models/minesafe_yolo11s_best.pt` | `18.27 MB` | Native YOLO11s (`imgsz=640`, configurable `conf`/`iou`) |
| `rtdetr` | `models/minesafe_rtdetr_v2_best.pt` *(fallback: `models/minesafe_rtdetr_best.pt`)* | `63.19 MB` | RT-DETR-L v2 (`imgsz=640`) + per-class `torchvision.ops.nms` deduplication (`iou_threshold`) preserving exact v2 accuracy (`55.37%` Val mAP@50 with NMS) |

* **Exclusive Lazy Loading:** Only one active model stays loaded in RAM/VRAM at a time; switching models automatically unloads the previous checkpoint (`gc.collect()` + `torch.cuda.empty_cache()`).
* **13 Harmonized Classes:** `person`, `helmet`, `no_helmet`, `vest`, `no_vest`, `gloves`, `no_gloves`, `goggles`, `no_goggle`, `boots`, `no_boots`, `mask`, `forklift`.
* **No Accuracy Downgrade:** Image sizes, per-class NMS deduplication, compliance containment rules, and cropped-torso footwear guards execute identically across local and container environments.

---

## 7. Environment Variables Reference

### Backend (`.env` / Container Environment)

| Variable | Default | Required? | Purpose |
| :--- | :--- | :---: | :--- |
| `PORT` | `8000` | No | Listening HTTP port for Uvicorn (`$PORT` injected by most PaaS platforms) |
| `CORS_ORIGIN` | `*` | Recommended in Prod | Comma-separated allowed origins (e.g. `https://your-app.vercel.app,http://127.0.0.1:5173`) or `*` |
| `MINESAFE_DEVICE` | `auto` | No | `auto` (prefers CUDA GPU if available, otherwise CPU), `cpu`, or `cuda:0` |
| `MINESAFE_DISABLE_RTDETR` | `false` | No | Keep `false` on `>= 2 GB RAM` hosts; set `true` only on legacy `512 MB` RAM hosts |
| `DATABASE_URL` | `sqlite:///backend/minesafe.db` | Recommended in Docker | SQLAlchemy database URL; mount persistent storage and set e.g. `sqlite:////app/data/minesafe.db` |
| `YOLO11S_MODEL_URL` | `""` | No | Optional HTTPS fallback download URL if `models/minesafe_yolo11s_best.pt` is omitted |
| `RTDETR_MODEL_URL` | `""` | No | Optional HTTPS fallback download URL if `models/minesafe_rtdetr_v2_best.pt` is omitted |

### Frontend (`frontend/.env` / Vercel Dashboard)

| Variable | Default | Required? | Purpose |
| :--- | :--- | :---: | :--- |
| `VITE_API_URL` | `""` on localhost, else fallback Render URL | **Yes (in Prod)** | Deployed backend base URL without trailing slash (must be rebuilt into static bundle if changed) |

---

## 8. Database Setup & Persistence

* **Automatic Initialization:** On FastAPI startup, [`ensure_schema()`](backend/app/database.py) runs `Base.metadata.create_all()` and non-destructive schema checks automatically — **no external migration tool is required**.
* **Tables Created:**
  * `detection_events` — scan history (`event_id`, `source_type`, `zone`, `model_name`, workers, violations, `compliance_rate`, `inference_time_ms`, media paths)
  * `detected_objects` — per-box detection telemetry
  * `incident_logs` — non-compliance & forklift proximity alerts
  * `system_settings` — persisted UI settings (`confidence_threshold`, `iou_threshold`, `audio_alarm`, `turnstile_lock`, `required_ppe`)
* **Container Persistence:** Containers have ephemeral filesystems by default. Always mount a persistent disk volume (e.g. `/app/data`) and set `DATABASE_URL=sqlite:////app/data/minesafe.db` (plus optionally persist `/app/backend/uploads` and `/app/backend/annotated` if long-term image/video archives are needed).

---

## 9. Health Checks

Verify the running backend with:

```bash
# Fast liveness check (no model loading)
curl -fsS http://127.0.0.1:8000/health

# Full system + dual-model availability telemetry
curl -fsS http://127.0.0.1:8000/api/system/health

# Optional warm-up of each engine
curl -fsS -X POST "http://127.0.0.1:8000/api/system/warmup?model=yolo11s"
curl -fsS -X POST "http://127.0.0.1:8000/api/system/warmup?model=rtdetr"
```

Expected `/api/system/health` payload highlights:
* `"status": "ONLINE"`
* `available_models` shows both `"yolo11s"` (`minesafe_yolo11s_best.pt`, `available: true`) and `"rtdetr"` (`minesafe_rtdetr_v2_best.pt`, `available: true`) with `"classes_count": 13`.

---

## 10. Image, Video & Webcam Verification

### API Smoke Checks
```bash
# 1. Image Detection (YOLO11s & RT-DETR-L v2)
curl -fsS -F "file=@frontend/public/samples/sample_ppe_combinations.jpg" -F "model=yolo11s" http://127.0.0.1:8000/api/detect/image
curl -fsS -F "file=@frontend/public/samples/sample_ppe_combinations.jpg" -F "model=rtdetr"  http://127.0.0.1:8000/api/detect/image

# 2. Video Batch Detection (H.264 annotated MP4 output)
curl -fsS -F "file=@frontend/public/samples/sample_construction_workers.mp4" -F "model=rtdetr" -F "frame_stride=10" http://127.0.0.1:8000/api/detect/video

# 3. Settings Persistence Round-Trip
curl -fsS http://127.0.0.1:8000/api/settings
```

### Browser End-to-End Flow
1. Open the frontend URL (`http://127.0.0.1:5173/` or your HTTPS Vercel URL).
2. Check **Model Comparison** (`YOLO11s` vs `RT-DETR-L v2`) and **Dataset Information** load metrics without network errors.
3. In **AI Image Detection**, run one bundled scene using **YOLO11s**, then switch to **RT-DETR-L** and run again; verify bounding boxes, compliance checklist, and evidence download work.
4. In **Video Detection**, play a bundled H.264 clip, test **Live Scan**, switch models mid-playback, and run **Full Video Audit** to verify the annotated MP4 plays in `<video>`.
5. In **Live Webcam Detection**, grant camera permission *(requires HTTPS in production or `localhost`/`127.0.0.1` locally)*, start camera scanning, switch between `YOLO11s` and `RT-DETR-L`, and stop to confirm the session saves into **Detection History**.

---

## 11. Common Deployment Errors & Solutions

| Symptom / Error | Root Cause | Solution |
| :--- | :--- | :--- |
| Container crashes (`502` / `Killed` / Exit `137`) when selecting `RT-DETR-L` | Host has only `512 MB` RAM (e.g., Render Free); `RT-DETR-L` peaks at `1,046.32 MB` RSS | Deploy backend to a host with **`>= 2 GB RAM`**. Only use `MINESAFE_DISABLE_RTDETR=true` on emergency `512 MB` fallback hosts |
| Browser console reports `CORS policy` error calling backend | `CORS_ORIGIN` excludes your deployed Vercel/custom frontend domain | Set `CORS_ORIGIN=https://<your-vercel-domain>` (or `*`) on the backend and restart |
| Annotated video won't play in Chrome/Safari (`MEDIA_ERR_SRC_NOT_SUPPORTED`) | Raw OpenCV `mp4v` fallback failed to transcode because `ffmpeg` was unavailable | Ensure `ffmpeg` (included in `Dockerfile`) and `imageio-ffmpeg>=0.5.1` are installed |
| Frontend in production still calls `https://minesafe-ajaz.onrender.com` | `VITE_API_URL` was missing or added without triggering a new Vercel build | Set `VITE_API_URL=https://<your-backend>` in Vercel **and redeploy** (Vite bakes `VITE_*` at build time) |
| Client-side page refresh (`/analytics`, etc.) returns `404` on static host | Missing SPA fallback rewrite to `/index.html` | Keep [`frontend/vercel.json`](frontend/vercel.json) rewrites configured and Vercel Root Directory = `frontend` |
| `navigator.mediaDevices.getUserMedia` blocked on Live Webcam | Browser opened over plain `http://` on a non-localhost IP | Serve the frontend over **HTTPS** (automatic on Vercel / Caddy / reverse proxies) |
| Detection history resets after container redeploy | SQLite file written inside ephemeral container layer | Mount persistent volume (`/app/data`) and set `DATABASE_URL=sqlite:////app/data/minesafe.db` |

---

## 12. Items Requiring Original Developer Ownership

If another engineer deploys this repository independently, everything in source code and weights works out of the box, **except** the following account-bound assets that remain owned by the original developer (`@Ajaz002`):
1. **Vercel & Render Dashboard Access:** Changing production DNS, `VITE_API_URL`, or Render auto-deploy/billing settings for `https://mine-safe-ivory.vercel.app/` and `https://minesafe-ajaz.onrender.com/`. A new developer deploying independently should connect their own Vercel/cloud project to their fork or this repo's `minesafe-v2` branch.
2. **Cloud Hosting Credentials / Student Verification:** Signing into a `>= 2 GB RAM` host (Azure for Students, ClawCloud, Hetzner, Cloud Run, OCI, or Render Standard).
3. **Original Developer's Local Historical SQLite Data (`backend/minesafe.db`):** Intentionally excluded from Git for privacy; a new deployment starts cleanly with an empty database (`ensure_schema()` initializes tables automatically on boot).

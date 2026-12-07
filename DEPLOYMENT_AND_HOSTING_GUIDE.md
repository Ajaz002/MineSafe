# MineSafe Phase 9 Deployment & Dual-Model Hosting Guide

## 1. Local Readiness Summary
- **Backend Models:**
  - `YOLO11s` (`models/minesafe_yolo11s_best.pt`, `18.27 MB`, default)
  - `RT-DETR-L` (`models/minesafe_rtdetr_v2_best.pt` / `models/minesafe_rtdetr_best.pt`, `~63.2 MB`)
- **Frontend API Fallback (`frontend/src/api/client.js`):** Uses relative same-origin `/api` on `localhost`/`127.0.0.1` and `VITE_API_URL` in production (falling back to `https://minesafe-ajaz.onrender.com` if `VITE_API_URL` is unset).
- **Important Memory Constraint:**
  - Isolated CPU process profiling (`backend/app/data/benchmark_metrics.json`) showed PyTorch + FastAPI base imports consume `~559.5 MB` RSS, `YOLO11s` peaks at `802.41 MB` RSS, and `RT-DETR-L` peaks at `1046.32 MB` RSS.
  - Free `512 MB` hosts (Render Free, Koyeb Free) **cannot** run `RT-DETR-L` without hitting Out-of-Memory (`OOM`).

## 2. Recommended Free-Tier Cloud Hosts (No Workarounds, Both Models Active)

### Option A — ClawCloud Run (Recommended: ₹0, No Credit Card)
- **Eligibility:** Free `$5/month` recurring credit for GitHub accounts `>= 180` days old; **no credit card required**.
- **Setup:**
  1. Connect your GitHub repository (`Ajaz002/MineSafe`) or pre-built Docker image using the root `Dockerfile`.
  2. Allocate `0.5–1 vCPU` and **`2 GB RAM`** (stays inside the `$5/month` credit with `MINESAFE_DEVICE=cpu`).
  3. Set environment variables:
     - `MINESAFE_DEVICE=cpu`
     - `MINESAFE_DISABLE_RTDETR=false`
     - Optional: `RTDETR_MODEL_URL=<public GitHub Release asset URL>` if you exclude `.pt` from the container image, or copy `models/minesafe_rtdetr_v2_best.pt` directly in `Dockerfile`.
  4. In Vercel (`frontend`), set `VITE_API_URL=https://<your-clawcloud-service-domain>` and redeploy.

### Option B — Oracle Cloud Infrastructure (OCI) Always Free ARM (₹0 Forever, Card Verification)
- **Specs:** Up to `4 ARM OCPUs` and **`24 GB RAM`** free forever.
- **Note:** Requires a debit/credit card for identity verification at signup (never billed on Always Free shapes) and depends on regional ARM host capacity.

## 3. Preparing `Dockerfile` When Ready to Deploy (Do Not Modify Before Approval)
To include both trained checkpoints directly in Docker (simplest zero-external-download setup):
```dockerfile
COPY models/minesafe_yolo11s_best.pt /app/models/minesafe_yolo11s_best.pt
COPY models/minesafe_rtdetr_v2_best.pt /app/models/minesafe_rtdetr_v2_best.pt
COPY models/minesafe_rtdetr_best.pt /app/models/minesafe_rtdetr_best.pt
```
And install `imageio-ffmpeg` (already added to `backend/requirements.txt`) alongside system `ffmpeg` for H.264 video rendering.

## 4. Exact Steps Before Public Push & Deployment
1. Run final local verification & confirm `RT-DETR-L v2` report metrics.
2. Verify `git status` contains zero large raw files (`Datasets/`, `processed_dataset/`, `rtdetr-l.pt`, `models/*_last.pt` are ignored cleanly by `.gitignore`).
3. Commit and push cleanly to `https://github.com/Ajaz002/MineSafe.git` (`main`).
4. Deploy backend container -> set `VITE_API_URL` in Vercel -> verify live `/api/system/health`, Image/Video/Webcam switching across both `YOLO11s` and `RT-DETR-L`.

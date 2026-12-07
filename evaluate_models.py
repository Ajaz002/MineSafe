"""
MineSafe Phase 3: Fair Evaluation, Latency & Memory Benchmarking
Evaluates YOLO11s and RT-DETR-L identically on valid & test splits, measures GPU/CPU
latency & FPS on identical sample images, and profiles isolated process RAM.
Never modifies existing weights, datasets, training runs, frontend, or backend.
"""
import argparse
import gc
import json
import os
import subprocess
import sys
import time
from pathlib import Path

import cv2
import numpy as np
import psutil
import torch
from ultralytics import RTDETR, YOLO


ROOT = Path(__file__).resolve().parent
DATA_YAML = ROOT / "processed_dataset" / "data.yaml"
YOLO_WEIGHTS = ROOT / "models" / "minesafe_yolo11s_best.pt"
RTDETR_WEIGHTS = ROOT / "models" / "minesafe_rtdetr_best.pt"
BENCHMARK_DIR = ROOT / "runs" / "benchmark"
SAMPLES_DIR = ROOT / "frontend" / "public" / "samples"

EXPECTED_CLASSES = {
    0: "person",
    1: "helmet",
    2: "no_helmet",
    3: "vest",
    4: "no_vest",
    5: "gloves",
    6: "no_gloves",
    7: "goggles",
    8: "no_goggle",
    9: "boots",
    10: "no_boots",
    11: "mask",
    12: "forklift",
}


def verify_class_mappings():
    """Verify both checkpoints share the exact 13-class MineSafe ontology."""
    yolo_m = YOLO(str(YOLO_WEIGHTS))
    rtdetr_m = RTDETR(str(RTDETR_WEIGHTS))

    y_names = {int(k): v for k, v in yolo_m.names.items()}
    r_names = {int(k): v for k, v in rtdetr_m.names.items()}

    report = {
        "expected_classes": EXPECTED_CLASSES,
        "yolo11s_names": y_names,
        "rtdetr_names": r_names,
        "yolo_matches_expected": y_names == EXPECTED_CLASSES,
        "rtdetr_matches_expected": r_names == EXPECTED_CLASSES,
        "models_match_each_other": y_names == r_names,
    }
    del yolo_m, rtdetr_m
    gc.collect()
    return report


def run_split_eval(model_key: str, split: str, imgsz: int = 640, batch: int = 8):
    """Run .val() on a specific split using identical settings."""
    weights = YOLO_WEIGHTS if model_key == "yolo11s" else RTDETR_WEIGHTS
    cls_type = YOLO if model_key == "yolo11s" else RTDETR

    run_name = f"{model_key}_{split}"
    print(f"\n[Eval] Running {model_key.upper()} on split='{split}' (imgsz={imgsz}, batch={batch})...")

    gc.collect()
    if torch.cuda.is_available():
        torch.cuda.empty_cache()

    model = cls_type(str(weights))
    metrics = model.val(
        data=str(DATA_YAML),
        split=split,
        imgsz=imgsz,
        batch=batch,
        device=0 if torch.cuda.is_available() else "cpu",
        project=str(BENCHMARK_DIR),
        name=run_name,
        exist_ok=True,
        plots=True,
        verbose=False,
    )

    summary_rows = {row["Class"]: row for row in metrics.summary(normalize=True, decimals=5)}
    nt_per_class = metrics.nt_per_class if metrics.nt_per_class is not None else np.zeros(13, dtype=int)
    nt_per_image = metrics.nt_per_image if metrics.nt_per_image is not None else np.zeros(13, dtype=int)

    per_class = {}
    zero_instance_classes = []

    for cid, cname in EXPECTED_CLASSES.items():
        instances = int(nt_per_class[cid]) if cid < len(nt_per_class) else 0
        images_cnt = int(nt_per_image[cid]) if cid < len(nt_per_image) else 0
        if instances == 0 or cname not in summary_rows:
            zero_instance_classes.append(cname)
            per_class[cname] = {
                "class_id": cid,
                "images": images_cnt,
                "instances": 0,
                "evaluated": False,
                "note": "Zero ground-truth instances in split",
                "precision": None,
                "recall": None,
                "f1": None,
                "mAP50": None,
                "mAP50_95": None,
            }
        else:
            row = summary_rows[cname]
            per_class[cname] = {
                "class_id": cid,
                "images": int(row["Images"]),
                "instances": int(row["Instances"]),
                "evaluated": True,
                "precision": float(row["Box-P"]),
                "recall": float(row["Box-R"]),
                "f1": float(row["Box-F1"]),
                "mAP50": float(row["mAP50"]),
                "mAP50_95": float(row["mAP50-95"]),
            }

    overall = {
        "precision": round(float(metrics.results_dict.get("metrics/precision(B)", 0.0)), 5),
        "recall": round(float(metrics.results_dict.get("metrics/recall(B)", 0.0)), 5),
        "mAP50": round(float(metrics.results_dict.get("metrics/mAP50(B)", 0.0)), 5),
        "mAP50_95": round(float(metrics.results_dict.get("metrics/mAP50-95(B)", 0.0)), 5),
        "speed_ms": {k: round(float(v), 2) for k, v in (metrics.speed or {}).items()},
        "save_dir": str(BENCHMARK_DIR / run_name),
        "confusion_matrix_exists": (BENCHMARK_DIR / run_name / "confusion_matrix.png").exists(),
        "confusion_matrix_normalized_exists": (BENCHMARK_DIR / run_name / "confusion_matrix_normalized.png").exists(),
    }

    del model
    gc.collect()
    if torch.cuda.is_available():
        torch.cuda.empty_cache()

    return {
        "overall": overall,
        "zero_instance_classes": zero_instance_classes,
        "per_class": per_class,
    }


def benchmark_latency(model_key: str, device: str, imgsz: int = 640, rounds: int = 3):
    """Benchmark single-image inference latency and FPS across sample images."""
    sample_paths = sorted(SAMPLES_DIR.glob("*.jpg"))
    images = [(p.name, cv2.imread(str(p))) for p in sample_paths]
    images = [(n, img) for n, img in images if img is not None]

    weights = YOLO_WEIGHTS if model_key == "yolo11s" else RTDETR_WEIGHTS
    cls_type = YOLO if model_key == "yolo11s" else RTDETR
    model = cls_type(str(weights))

    # Warm-up passes
    for _ in range(2):
        _ = model.predict(source=images[0][1], imgsz=imgsz, conf=0.35, device=device, verbose=False)
        if device != "cpu" and torch.cuda.is_available():
            torch.cuda.synchronize()

    per_image_ms = []
    latencies = []
    for name, img in images:
        t_runs = []
        det_count = 0
        for _ in range(rounds):
            if device != "cpu" and torch.cuda.is_available():
                torch.cuda.synchronize()
            t0 = time.perf_counter()
            res = model.predict(source=img, imgsz=imgsz, conf=0.35, device=device, verbose=False)
            if device != "cpu" and torch.cuda.is_available():
                torch.cuda.synchronize()
            dt_ms = (time.perf_counter() - t0) * 1000.0
            t_runs.append(dt_ms)
            latencies.append(dt_ms)
            det_count = len(res[0].boxes) if res and res[0].boxes is not None else 0

        mean_img_ms = sum(t_runs) / len(t_runs)
        per_image_ms.append({
            "image": name,
            "mean_ms": round(mean_img_ms, 2),
            "detections": det_count,
        })

    avg_ms = sum(latencies) / len(latencies)
    min_ms = min(latencies)
    max_ms = max(latencies)
    fps = 1000.0 / avg_ms if avg_ms > 0 else 0.0

    del model
    gc.collect()
    if torch.cuda.is_available():
        torch.cuda.empty_cache()

    return {
        "device": str(device),
        "images_tested": len(images),
        "rounds_per_image": rounds,
        "total_inferences": len(latencies),
        "mean_latency_ms": round(avg_ms, 2),
        "min_latency_ms": round(min_ms, 2),
        "max_latency_ms": round(max_ms, 2),
        "fps": round(fps, 2),
        "per_image": per_image_ms,
    }


def profile_ram_subprocess(mode: str):
    """Runs inside a fresh child Python process to measure exact CPU RSS footprint."""
    import fastapi  # noqa: F401
    import uvicorn  # noqa: F401
    import sqlalchemy  # noqa: F401

    proc = psutil.Process(os.getpid())
    torch.set_grad_enabled(False)
    torch.set_num_threads(1)

    sample_img = cv2.imread(str(SAMPLES_DIR / "sample_violation_worker.jpg"))

    def measure(tag):
        mem = proc.memory_info()
        return {
            "stage": tag,
            "rss_mb": round(mem.rss / (1024 ** 2), 2),
            "vms_mb": round(mem.vms / (1024 ** 2), 2),
        }

    stages = [measure("fastapi_base_imports")]

    if mode == "yolo11s":
        m = YOLO(str(YOLO_WEIGHTS))
        stages.append(measure("yolo11s_loaded"))
        with torch.inference_mode():
            _ = m.predict(source=sample_img, imgsz=640, conf=0.35, device="cpu", verbose=False)
        stages.append(measure("yolo11s_after_inference"))
    elif mode == "rtdetr":
        m = RTDETR(str(RTDETR_WEIGHTS))
        stages.append(measure("rtdetr_loaded"))
        with torch.inference_mode():
            _ = m.predict(source=sample_img, imgsz=640, conf=0.35, device="cpu", verbose=False)
        stages.append(measure("rtdetr_after_inference"))
    elif mode == "both_simultaneous":
        m1 = YOLO(str(YOLO_WEIGHTS))
        m2 = RTDETR(str(RTDETR_WEIGHTS))
        stages.append(measure("both_loaded"))
        with torch.inference_mode():
            _ = m1.predict(source=sample_img, imgsz=640, conf=0.35, device="cpu", verbose=False)
            _ = m2.predict(source=sample_img, imgsz=640, conf=0.35, device="cpu", verbose=False)
        stages.append(measure("both_after_inference"))

    peak_rss = max(s["rss_mb"] for s in stages)
    out = {
        "mode": mode,
        "peak_rss_mb": peak_rss,
        "fits_512mb_limit": peak_rss < 512.0,
        "margin_512mb_mb": round(512.0 - peak_rss, 2),
        "stages": stages,
    }
    print(json.dumps(out))


def run_ram_profiles():
    """Launch isolated child processes for clean memory profiling."""
    profiles = {}
    for mode in ["yolo11s", "rtdetr", "both_simultaneous"]:
        cmd = [sys.executable, str(Path(__file__).resolve()), "--profile-ram", mode]
        proc = subprocess.run(cmd, capture_output=True, text=True, cwd=str(ROOT))
        # Parse last JSON line from stdout
        json_line = None
        for line in reversed(proc.stdout.strip().splitlines()):
            line = line.strip()
            if line.startswith("{") and line.endswith("}"):
                json_line = line
                break
        if json_line:
            profiles[mode] = json.loads(json_line)
        else:
            profiles[mode] = {"error": proc.stderr[-500:] or proc.stdout[-500:]}
    return profiles


def main():
    parser = argparse.ArgumentParser(description="MineSafe Phase 3 Fair Benchmark Suite")
    parser.add_argument("--profile-ram", choices=["yolo11s", "rtdetr", "both_simultaneous"], help="Internal child-process RAM profiler")
    args = parser.parse_args()

    if args.profile_ram:
        profile_ram_subprocess(args.profile_ram)
        return

    BENCHMARK_DIR.mkdir(parents=True, exist_ok=True)
    print("=" * 72)
    print("MINESAFE PHASE 3: FAIR BENCHMARKING (YOLO11s vs RT-DETR-L)")
    print("=" * 72)

    class_verification = verify_class_mappings()
    print("[1/5] Class Mapping Match:", class_verification["models_match_each_other"])

    print("\n[2/5] Evaluating on VALID split (1,985 images, 13 classes)...")
    yolo_val = run_split_eval("yolo11s", "val", imgsz=640, batch=8)
    rtdetr_val = run_split_eval("rtdetr", "val", imgsz=640, batch=8)

    print("\n[3/5] Evaluating on TEST split (872 images)...")
    yolo_test = run_split_eval("yolo11s", "test", imgsz=640, batch=8)
    rtdetr_test = run_split_eval("rtdetr", "test", imgsz=640, batch=8)

    print("\n[4/5] Benchmarking Latency & FPS on identical sample images...")
    latency = {
        "yolo11s": {
            "cpu": benchmark_latency("yolo11s", "cpu", imgsz=640, rounds=3),
            "gpu": benchmark_latency("yolo11s", "0", imgsz=640, rounds=3) if torch.cuda.is_available() else None,
        },
        "rtdetr": {
            "cpu": benchmark_latency("rtdetr", "cpu", imgsz=640, rounds=3),
            "gpu": benchmark_latency("rtdetr", "0", imgsz=640, rounds=3) if torch.cuda.is_available() else None,
        },
    }

    print("\n[5/5] Profiling isolated CPU RAM usage (Render 512 MB feasibility)...")
    ram_profiles = run_ram_profiles()

    report = {
        "generated_at": time.strftime("%Y-%m-%d %H:%M:%S"),
        "evaluation_settings": {
            "imgsz": 640,
            "val_batch": 8,
            "dataset_yaml": str(DATA_YAML),
            "yolo11s_weights": str(YOLO_WEIGHTS),
            "yolo11s_size_bytes": YOLO_WEIGHTS.stat().st_size,
            "rtdetr_weights": str(RTDETR_WEIGHTS),
            "rtdetr_size_bytes": RTDETR_WEIGHTS.stat().st_size,
        },
        "class_verification": class_verification,
        "validation_split": {
            "yolo11s": yolo_val,
            "rtdetr": rtdetr_val,
        },
        "test_split": {
            "yolo11s": yolo_test,
            "rtdetr": rtdetr_test,
        },
        "latency_benchmark": latency,
        "ram_profiles_cpu": ram_profiles,
    }

    out_path = BENCHMARK_DIR / "model_comparison_metrics.json"
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)

    print("\n" + "=" * 72)
    print(f"BENCHMARK COMPLETE — SAVED TO: {out_path}")
    print("=" * 72)


if __name__ == "__main__":
    main()

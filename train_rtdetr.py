"""
MineSafe: RT-DETR-L Training Pipeline & GPU Memory Verifier
Trains or fine-tunes RT-DETR-L separately on the harmonized 13-class MineSafe dataset
without modifying YOLO11s weights, YOLO11s logs, or processed_dataset.
"""
import argparse
import csv
import gc
import json
import shutil
import sys
import time
from pathlib import Path

import torch
from ultralytics import RTDETR


DATA_YAML = Path("processed_dataset/data.yaml").resolve()
MODELS_DIR = Path("models").resolve()
RUNS_PROJECT = str(Path("runs/rtdetr").resolve())


def check_gpu_environment():
    """Verify CUDA GPU availability and print hardware memory summary."""
    if not torch.cuda.is_available():
        print("ERROR: CUDA device not detected! Exiting.")
        sys.exit(1)

    gpu_name = torch.cuda.get_device_name(0)
    total_vram_gb = torch.cuda.get_device_properties(0).total_memory / (1024 ** 3)
    free_vram_gb = torch.cuda.mem_get_info()[0] / (1024 ** 3)
    print(f"Target GPU: {gpu_name}")
    print(f"Total VRAM: {total_vram_gb:.2f} GB | Free VRAM: {free_vram_gb:.2f} GB")
    return total_vram_gb


def run_memory_check(batches=(4, 8), imgsz=640, amp=False, weights="rtdetr-l.pt"):
    """
    Runs a short (~1% dataset, 1-epoch) training pass per candidate batch size
    to measure real peak CUDA VRAM allocation and throughput on RTX 4050 6 GB.
    """
    print("=" * 70)
    print("MINESAFE: RT-DETR-L SHORT GPU MEMORY CHECK")
    print("=" * 70)
    total_vram_gb = check_gpu_environment()

    if not DATA_YAML.exists():
        print(f"ERROR: Dataset configuration not found at {DATA_YAML}")
        sys.exit(1)

    results_summary = []

    for batch_size in batches:
        print(f"\n--- Testing batch={batch_size}, imgsz={imgsz}, amp={amp}, weights={weights} ---")
        gc.collect()
        torch.cuda.empty_cache()
        if torch.cuda.is_available():
            torch.cuda.init()
            torch.cuda.reset_peak_memory_stats(0)

        run_name = f"mem_check_b{batch_size}"
        start_t = time.time()
        try:
            model = RTDETR(weights)
            model.train(
                data=str(DATA_YAML),
                epochs=1,
                fraction=0.01,
                batch=batch_size,
                imgsz=imgsz,
                device=0,
                workers=2,
                amp=amp,
                deterministic=False,
                val=False,
                save=False,
                plots=False,
                project=RUNS_PROJECT,
                name=run_name,
                exist_ok=True,
                verbose=False,
            )
            elapsed = time.time() - start_t
            peak_alloc_mb = torch.cuda.max_memory_allocated(0) / (1024 ** 2)
            peak_reserved_mb = torch.cuda.max_memory_reserved(0) / (1024 ** 2)
            headroom_mb = (total_vram_gb * 1024) - peak_reserved_mb

            print(
                f"[PASS] batch={batch_size} | Peak Allocated: {peak_alloc_mb:.1f} MB | "
                f"Peak Reserved: {peak_reserved_mb:.1f} MB | Headroom: {headroom_mb:.1f} MB | "
                f"Time (~88 imgs): {elapsed:.1f}s"
            )
            results_summary.append({
                "batch": batch_size,
                "status": "PASS",
                "peak_allocated_mb": round(peak_alloc_mb, 1),
                "peak_reserved_mb": round(peak_reserved_mb, 1),
                "headroom_mb": round(headroom_mb, 1),
                "sample_elapsed_s": round(elapsed, 2),
            })
            del model
        except torch.cuda.OutOfMemoryError as e:
            print(f"[OOM] batch={batch_size} exceeded GPU VRAM: {e}")
            results_summary.append({"batch": batch_size, "status": "CUDA_OOM"})
        except Exception as e:
            print(f"[ERROR] batch={batch_size} failed: {e}")
            results_summary.append({"batch": batch_size, "status": f"ERROR: {e}"})
        finally:
            gc.collect()
            torch.cuda.empty_cache()

    print("\n" + "=" * 70)
    print("GPU MEMORY CHECK SUMMARY")
    print("=" * 70)
    print(json.dumps(results_summary, indent=2))
    return results_summary


def train_rtdetr(
    weights="rtdetr-l.pt",
    run_name="minesafe_rtdetr_l",
    save_prefix="minesafe_rtdetr",
    epochs=25,
    batch=4,
    imgsz=640,
    patience=8,
    amp=False,
    workers=4,
    lr0=0.0001,
    lrf=0.01,
    warmup_epochs=3.0,
    cls=0.5,
    mosaic=1.0,
    mixup=0.0,
    close_mosaic=10,
    save_period=-1,
):
    """Run RT-DETR-L training or fine-tuning on the harmonized 13-class MineSafe dataset."""
    print("=" * 70)
    print(f"MINESAFE: COMMENCING RT-DETR-L TRAINING ({run_name})")
    print(f"Source Weights: {weights} -> Output Prefix: models/{save_prefix}_best.pt")
    print("=" * 70)
    check_gpu_environment()

    if not DATA_YAML.exists():
        print(f"ERROR: Dataset configuration not found at {DATA_YAML}")
        sys.exit(1)

    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    Path(RUNS_PROJECT).mkdir(parents=True, exist_ok=True)

    best_dest = MODELS_DIR / f"{save_prefix}_best.pt"
    last_dest = MODELS_DIR / f"{save_prefix}_last.pt"
    weights_path = Path(weights).resolve() if Path(weights).exists() else None
    if weights_path and weights_path in (best_dest.resolve(), last_dest.resolve()):
        print(
            f"ERROR: Refusing to overwrite input checkpoint {weights_path} in-place. "
            "Use a distinct --save-prefix (e.g. --save-prefix minesafe_rtdetr_v2)."
        )
        sys.exit(1)

    start_time = time.time()

    try:
        model = RTDETR(weights)
        model.train(
            data=str(DATA_YAML),
            epochs=epochs,
            batch=batch,
            imgsz=imgsz,
            patience=patience,
            device=0,
            workers=workers,
            optimizer="AdamW",
            lr0=lr0,
            lrf=lrf,
            warmup_epochs=warmup_epochs,
            cls=cls,
            mosaic=mosaic,
            mixup=mixup,
            close_mosaic=close_mosaic,
            cos_lr=True,
            amp=amp,
            deterministic=False,
            save=True,
            save_period=save_period,
            plots=True,
            project=RUNS_PROJECT,
            name=run_name,
            exist_ok=True,
            verbose=True,
        )

        train_duration = time.time() - start_time
        hours, rem = divmod(train_duration, 3600)
        minutes, seconds = divmod(rem, 60)
        print(f"\n[RT-DETR Training Finished] Total Duration: {int(hours)}h {int(minutes)}m {seconds:.1f}s")

        # Locate generated weights (check configured RUNS_PROJECT and Ultralytics default runs dir)
        run_dir = Path(RUNS_PROJECT) / run_name
        if not (run_dir / "weights" / "best.pt").exists():
            trainer_save = getattr(getattr(model, "trainer", None), "save_dir", None)
            if trainer_save and (Path(trainer_save) / "weights" / "best.pt").exists():
                run_dir = Path(trainer_save)

        best_src = run_dir / "weights" / "best.pt"
        last_src = run_dir / "weights" / "last.pt"

        if best_src.exists():
            shutil.copy2(best_src, best_dest)
            print(f"Saved best RT-DETR weights to: {best_dest} ({best_dest.stat().st_size / (1024**2):.2f} MB)")
        if last_src.exists():
            shutil.copy2(last_src, last_dest)
            print(f"Saved last RT-DETR weights to: {last_dest} ({last_dest.stat().st_size / (1024**2):.2f} MB)")

        # Parse results.csv for best epoch and validation metrics
        results_csv = run_dir / "results.csv"
        summary = {
            "model": "RT-DETR-L",
            "source_weights": str(weights),
            "run_dir": str(run_dir),
            "training_duration_seconds": round(train_duration, 2),
            "best_checkpoint": str(best_dest) if best_dest.exists() else None,
            "best_checkpoint_bytes": best_dest.stat().st_size if best_dest.exists() else None,
            "last_checkpoint": str(last_dest) if last_dest.exists() else None,
            "last_checkpoint_bytes": last_dest.stat().st_size if last_dest.exists() else None,
            "save_period": save_period,
        }
        if results_csv.exists():
            with open(results_csv, newline="", encoding="utf-8") as f:
                rows = [{k.strip(): v.strip() for k, v in row.items()} for row in csv.DictReader(f)]
            if rows:
                def fitness(r):
                    m50 = float(r.get("metrics/mAP50(B)", 0.0) or 0.0)
                    m5095 = float(r.get("metrics/mAP50-95(B)", 0.0) or 0.0)
                    return 0.1 * m50 + 0.9 * m5095

                best_row = max(rows, key=fitness)
                summary["epochs_completed"] = int(float(rows[-1]["epoch"]))
                summary["best_epoch"] = int(float(best_row["epoch"]))
                summary["val_metrics_at_best_epoch"] = {
                    "precision": float(best_row.get("metrics/precision(B)", 0.0)),
                    "recall": float(best_row.get("metrics/recall(B)", 0.0)),
                    "mAP50": float(best_row.get("metrics/mAP50(B)", 0.0)),
                    "mAP50_95": float(best_row.get("metrics/mAP50-95(B)", 0.0)),
                }

        summary_path = run_dir / f"{save_prefix}_training_summary.json"
        with open(summary_path, "w", encoding="utf-8") as f:
            json.dump(summary, f, indent=2)

        print("\n" + "=" * 70)
        print("RT-DETR-L TRAINING SUMMARY")
        print("=" * 70)
        print(json.dumps(summary, indent=2))

    except torch.cuda.OutOfMemoryError as e:
        print(f"\n[CRITICAL ERROR] CUDA Out of Memory during RT-DETR training: {e}")
        torch.cuda.empty_cache()
        sys.exit(2)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="MineSafe RT-DETR-L Trainer & VRAM Checker")
    parser.add_argument("--mem-check", action="store_true", help="Run short GPU memory check only")
    parser.add_argument("--train", action="store_true", help="Run full RT-DETR-L training/fine-tuning")
    parser.add_argument("--weights", type=str, default="rtdetr-l.pt", help="Initial or base weights path")
    parser.add_argument("--run-name", type=str, default="minesafe_rtdetr_l", help="Run folder name inside runs/rtdetr")
    parser.add_argument("--save-prefix", type=str, default="minesafe_rtdetr", help="Checkpoint prefix in models/")
    parser.add_argument("--epochs", type=int, default=25)
    parser.add_argument("--batch", type=int, default=4)
    parser.add_argument("--imgsz", type=int, default=640)
    parser.add_argument("--patience", type=int, default=8)
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--lr0", type=float, default=0.0001)
    parser.add_argument("--lrf", type=float, default=0.01)
    parser.add_argument("--warmup-epochs", type=float, default=3.0)
    parser.add_argument("--cls", type=float, default=0.5)
    parser.add_argument("--mosaic", type=float, default=1.0)
    parser.add_argument("--mixup", type=float, default=0.0)
    parser.add_argument("--close-mosaic", type=int, default=10)
    parser.add_argument("--save-period", type=int, default=-1, help="Save epochN.pt every N epochs (-1 disables)")
    parser.add_argument("--amp", action="store_true", help="Enable AMP (disabled by default per Ultralytics RT-DETR note)")
    args = parser.parse_args()

    if args.mem_check:
        run_memory_check(batches=(4, 8), imgsz=args.imgsz, amp=args.amp, weights=args.weights)
    elif args.train:
        train_rtdetr(
            weights=args.weights,
            run_name=args.run_name,
            save_prefix=args.save_prefix,
            epochs=args.epochs,
            batch=args.batch,
            imgsz=args.imgsz,
            patience=args.patience,
            amp=args.amp,
            workers=args.workers,
            lr0=args.lr0,
            lrf=args.lrf,
            warmup_epochs=args.warmup_epochs,
            cls=args.cls,
            mosaic=args.mosaic,
            mixup=args.mixup,
            close_mosaic=args.close_mosaic,
            save_period=args.save_period,
        )
    else:
        parser.print_help()

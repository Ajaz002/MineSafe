"""
Compliance Reports & Statutory Audit Export Endpoints
Generates reports and CSV exports strictly from live SQLite records.
"""
import csv
import io
from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session
from sqlalchemy import func

from ..database import get_db
from ..models_db import DetectionEvent, DetectedObject, IncidentLog
from .analytics import GEAR_MAPPING

router = APIRouter(prefix="/api/reports", tags=["Reports"])


@router.get("/summary")
def get_report_summary(
    model: Optional[str] = Query(None, description="Optional filter: all, yolo11s, rtdetr"),
    db: Session = Depends(get_db),
):
    """Generates official OSHA/MSHA safety compliance executive summary from SQLite."""
    query = db.query(DetectionEvent)
    model_filter = None
    if model:
        low = model.strip().lower()
        if "yolo" in low:
            model_filter = "YOLO11s"
        elif "detr" in low:
            model_filter = "RT-DETR-L"
    if model_filter:
        query = query.filter(DetectionEvent.model_name == model_filter)

    events = query.order_by(DetectionEvent.timestamp.desc()).all()
    event_ids = [e.id for e in events]

    total_scans = len(events)
    total_workers = sum(int(e.total_persons or 0) for e in events)
    total_violations = sum(int(e.total_violations or 0) for e in events)

    worker_events = [e for e in events if (e.total_persons or 0) > 0]
    compliant_scans = sum(1 for e in worker_events if e.is_compliant is True)
    violation_scans = sum(1 for e in events if e.is_compliant is False)

    if worker_events:
        valid_rates = [float(e.compliance_rate) for e in worker_events if e.compliance_rate is not None]
        compliance_rate = round(sum(valid_rates) / len(valid_rates), 1) if valid_rates else round(
            (compliant_scans / len(worker_events)) * 100, 1
        )
    else:
        compliance_rate = None

    class_counts = {}
    if event_ids:
        rows = (
            db.query(DetectedObject.class_name, func.count(DetectedObject.id))
            .filter(DetectedObject.event_id.in_(event_ids))
            .group_by(DetectedObject.class_name)
            .all()
        )
        class_counts = {str(c): int(cnt) for c, cnt in rows}

    equipment_audit = []
    for category, item_name, pos_cls, neg_cls in GEAR_MAPPING:
        pos_count = class_counts.get(pos_cls, 0)
        neg_count = class_counts.get(neg_cls, 0) if neg_cls else 0
        total_eval = pos_count + neg_count
        rate = round((pos_count / total_eval) * 100, 1) if total_eval > 0 else None
        equipment_audit.append({
            "name": category,
            "item": item_name,
            "detections": pos_count,
            "violations": neg_count,
            "compliant_rate": rate,
            "evaluated": total_eval > 0,
            "status": (
                "NO DATA"
                if rate is None
                else ("PASSED" if rate >= 90 else "ATTENTION" if rate >= 75 else "FLAGGED")
            ),
        })

    models_used = sorted({e.model_name or "YOLO11s" for e in events})
    incidents_count = db.query(IncidentLog).count()

    if compliance_rate is None:
        benchmark_status = "PENDING SCANS WITH WORKERS"
    elif compliance_rate >= 90:
        benchmark_status = "MEETS OSHA >= 90% TARGET"
    else:
        benchmark_status = "BELOW 90% THRESHOLD — REVIEW REQUIRED"

    return {
        "report_ref": f"MS-{datetime.utcnow().strftime('%Y-%m-%d')}",
        "generated_at": datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S UTC"),
        "is_empty": total_scans == 0,
        "model_filter": model_filter or "All Models",
        "models_used": models_used,
        "total_scans": total_scans,
        "compliant_scans": compliant_scans,
        "violation_scans": violation_scans,
        "total_workers_audited": total_workers,
        "violations_logged": total_violations,
        "incidents_logged": incidents_count,
        "overall_compliance_rate": compliance_rate,
        "benchmark_status": benchmark_status,
        "certified_by": "MineSafe Dual-Model Vision Intelligence (YOLO11s & RT-DETR-L)",
        "equipment_stats": equipment_audit,
        "recent_events": [
            {
                "id": e.id,
                "timestamp": e.timestamp.strftime("%Y-%m-%d %H:%M:%S"),
                "source_type": e.source_type,
                "model_name": e.model_name or "YOLO11s",
                "total_persons": e.total_persons,
                "total_violations": e.total_violations,
                "compliance_rate": e.compliance_rate,
                "is_compliant": e.is_compliant,
                "inference_time_ms": e.inference_time_ms,
            }
            for e in events[:25]
        ],
    }


@router.get("/export/csv")
def export_csv(
    report_type: str = Query("events", description="events or incidents"),
    db: Session = Depends(get_db),
):
    """Streams real downloadable CSV audit records directly from SQLite."""
    buf = io.StringIO()
    writer = csv.writer(buf)

    if report_type == "incidents":
        writer.writerow([
            "Incident_ID",
            "Timestamp",
            "Worker_ID",
            "Violation_Type",
            "Severity",
            "Action_Taken",
            "Snapshot_Path",
        ])
        incidents = db.query(IncidentLog).order_by(IncidentLog.timestamp.desc()).all()
        for inc in incidents:
            writer.writerow([
                inc.id,
                inc.timestamp.strftime("%Y-%m-%d %H:%M:%S"),
                inc.worker_id,
                inc.violation_type,
                inc.severity,
                inc.action_taken,
                inc.snapshot_path or "",
            ])
        filename = f"minesafe_incidents_{datetime.utcnow().strftime('%Y%m%d_%H%M')}.csv"
    else:
        writer.writerow([
            "Event_ID",
            "Timestamp",
            "Source_Type",
            "Model_Name",
            "Workers_Detected",
            "Violations_Count",
            "Compliance_Rate_Pct",
            "Status",
            "Inference_Time_ms",
        ])
        events = db.query(DetectionEvent).order_by(DetectionEvent.timestamp.desc()).all()
        for e in events:
            if (e.total_persons or 0) == 0 and e.is_compliant is None:
                status_str = "UNABLE_TO_CALCULATE"
            elif e.is_compliant:
                status_str = "COMPLIANT"
            else:
                status_str = "VIOLATION"
            writer.writerow([
                e.id,
                e.timestamp.strftime("%Y-%m-%d %H:%M:%S"),
                e.source_type,
                e.model_name or "YOLO11s",
                int(e.total_persons or 0),
                int(e.total_violations or 0),
                "" if e.compliance_rate is None else e.compliance_rate,
                status_str,
                e.inference_time_ms,
            ])
        filename = f"minesafe_compliance_events_{datetime.utcnow().strftime('%Y%m%d_%H%M')}.csv"

    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )

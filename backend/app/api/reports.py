"""
backend/app/api/reports.py  -  TrueNet investigator report inbox.

GET   /api/investigator/reports                 list (optional ?status=)
GET   /api/investigator/reports/{id}            one report
PATCH /api/investigator/reports/{id}/status     update status
POST  /api/investigator/reports/{id}/case       link to an existing case
GET   /api/investigator/reports/{id}/analysis   prediction + entities + graph matches

NOTE: no authentication yet (demo mode). Add a login dependency before any real use.
"""
from typing import Optional

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

from app.services import report_service
from app.services.case_service import case_service

router = APIRouter(prefix="/api/investigator/reports", tags=["investigator-reports"])


class StatusUpdate(BaseModel):
    status: str


class CaseLink(BaseModel):
    case_id: str


def _get_or_404(report_id: str) -> dict:
    report = report_service.get_report(report_id)
    if not report:
        raise HTTPException(404, f"Report {report_id} not found")
    return report


@router.get("")
def list_reports(status: Optional[str] = Query(None)):
    if status and status not in report_service.VALID_STATUSES:
        raise HTTPException(400, f"status must be one of {sorted(report_service.VALID_STATUSES)}")
    reports = report_service.list_reports(status)
    return {"count": len(reports), "reports": reports}


@router.get("/{report_id}")
def get_report(report_id: str):
    report = _get_or_404(report_id)
    case_service.log_audit("Investigator", f"Viewed public report {report_id}", report_id, {})
    return report


@router.patch("/{report_id}/status")
def set_status(report_id: str, body: StatusUpdate):
    _get_or_404(report_id)
    if body.status not in report_service.VALID_STATUSES:
        raise HTTPException(400, f"status must be one of {sorted(report_service.VALID_STATUSES)}")
    updated = report_service.update_status(report_id, body.status)
    case_service.log_audit("Investigator", f"Set report {report_id} to {body.status}", report_id, {})
    return updated


@router.post("/{report_id}/case")
def link_to_case(report_id: str, body: CaseLink):
    _get_or_404(report_id)
    if body.case_id not in case_service.cached_cases:
        raise HTTPException(404, f"Case {body.case_id} not found")
    updated = report_service.link_case(report_id, body.case_id)
    case_service.log_audit(
        "Investigator", f"Linked report {report_id} to case {body.case_id}", report_id, {"case_id": body.case_id}
    )
    return updated


@router.get("/{report_id}/analysis")
def get_analysis(report_id: str):
    report = _get_or_404(report_id)
    entities = report.get("extracted_entities", {})
    return {
        "report_id": report_id,
        "prediction": report.get("prediction"),
        "confidence": report.get("confidence"),
        "extracted_entities": entities,
        "graph_matches": report_service.find_graph_matches(entities),
        "original_article_text": report.get("article_text"),
        "disclaimer": "Model score is an indicator, not proof. Entities are auto-extracted and need human verification.",
    }

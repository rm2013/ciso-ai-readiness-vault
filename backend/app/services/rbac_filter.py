"""Role-based visibility for executive and engineering findings."""

from __future__ import annotations

from app.schemas import Finding, Role


def filter_findings(findings: list[Finding], role: Role) -> tuple[list[Finding], int]:
    """Return visible findings and the number gated from this role.

    AppSec engineers see operational findings. Only the CISO / Security Lead
    role can see findings marked ``restricted_to_ciso`` (vendor legal exposure
    and network architecture gaps, for example).
    """

    if role is Role.CISO:
        return list(findings), 0
    visible = [finding for finding in findings if not finding.restricted_to_ciso]
    gated = len(findings) - len(visible)
    return visible, gated

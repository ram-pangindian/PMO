from __future__ import annotations

from typing import Optional

from fastapi import Header

from .errors import AppError


def require_admin_role(x_pmo_role: Optional[str] = Header(default="admin")) -> str:
    role = (x_pmo_role or "admin").strip().lower()
    if role != "admin":
        raise AppError(
            403,
            "You do not have permission to perform this action in Viewer / Executive mode.",
            "FORBIDDEN",
        )
    return role

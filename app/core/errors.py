from __future__ import annotations

from typing import Any


class AppError(Exception):
    def __init__(self, status_code: int, message: str, code: str = "ERROR", details: Any = None):
        super().__init__(message)
        self.status_code = status_code
        self.message = message
        self.code = code
        self.details = details

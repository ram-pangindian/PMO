from __future__ import annotations

import mimetypes
from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.core.config import STATIC_DIR
from app.core.database import init_db
from app.core.errors import AppError
from app.modules.projects.router import router as projects_router
from app.modules.resources.router import router as resources_router

# Guard against Windows Registry MIME misconfigurations (e.g. .css/.js -> text/plain)
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("application/javascript", ".js")


@asynccontextmanager
async def _lifespan(_app: FastAPI) -> AsyncIterator[None]:
    init_db()
    yield


def create_app() -> FastAPI:
    app = FastAPI(title="PMO Platform", version="1.0.0", lifespan=_lifespan)

    @app.middleware("http")
    async def static_no_cache_middleware(request: Request, call_next):
        response = await call_next(request)
        if request.url.path == "/" or request.url.path.startswith("/static/"):
            response.headers["Cache-Control"] = "no-cache"
        return response

    @app.exception_handler(AppError)
    async def app_error_handler(_request: Request, exc: AppError) -> JSONResponse:
        body: dict = {"code": exc.code, "message": exc.message}
        if exc.details is not None:
            body["errors"] = exc.details
        return JSONResponse(status_code=exc.status_code, content=body)

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        formatted = []
        for err in exc.errors():
            loc = ".".join(str(x) for x in err.get("loc", []) if x != "body")
            formatted.append({"field": loc or "request", "message": err.get("msg", "Invalid value")})
        return JSONResponse(
            status_code=400,
            content={
                "code": "VALIDATION_ERROR",
                "message": formatted[0]["message"] if formatted else "Validation failed",
                "errors": formatted,
            },
        )

    app.include_router(projects_router)
    app.include_router(resources_router)

    if STATIC_DIR.exists():
        app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

        @app.get("/")
        def serve_index() -> FileResponse:
            return FileResponse(str(STATIC_DIR / "index.html"))

    return app


app = create_app()

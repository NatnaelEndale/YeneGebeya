"""Temporary seams for shared services not merged yet.

When S2 and N2 land, replace only these functions:
- ``optional_current_user`` -> optional bearer token parser using N2's auth.
- ``media_url`` -> ``core.storage.url`` (S2).
- ``EnvelopeRoute`` -> global error handlers in ``core/`` (S2).
"""

import os
from collections.abc import Callable
from typing import Any, Protocol

from fastapi import Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute

from app.core.security import optional_user

from .errors import MarketplaceError


class CurrentUser(Protocol):
    id: int


optional_current_user = optional_user


def media_url(path: str | None) -> str | None:
    if not path:
        return None
    base = os.environ.get("PUBLIC_STORAGE_BASE_URL", "/media").rstrip("/")
    return f"{base}/{path.lstrip('/')}"


def _error(status_code: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={"error": {"code": code, "message": message}},
    )


class EnvelopeRoute(APIRoute):
    """Return marketplace and validation errors in the shared error envelope."""

    def get_route_handler(self) -> Callable[[Request], Any]:
        handler = super().get_route_handler()

        async def envelope_handler(request: Request) -> Response:
            try:
                return await handler(request)
            except MarketplaceError as exc:
                return _error(exc.status_code, exc.code, exc.message)
            except RequestValidationError as exc:
                first = exc.errors()[0]
                field = ".".join(str(p) for p in first["loc"][1:]) or "input"
                return _error(422, "VALIDATION_ERROR", f"{field}: {first['msg']}")

        return envelope_handler

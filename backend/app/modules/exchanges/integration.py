"""Integration seams for exchanges (wires to core security, tx, storage)."""

from collections.abc import Callable
from typing import Any, Protocol

from fastapi import Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute

from app.core import storage
from app.core.security import require_user
from app.core.tx import transaction

from .errors import ExchangeError


class CurrentUser(Protocol):
    id: int


current_user = require_user
media_url = storage.url
__all__ = ["CurrentUser", "EnvelopeRoute", "current_user", "media_url", "transaction"]


def _error(status_code: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={"error": {"code": code, "message": message}},
    )


class EnvelopeRoute(APIRoute):
    """Return exchange and validation errors in the shared error envelope."""

    def get_route_handler(self) -> Callable[[Request], Any]:
        handler = super().get_route_handler()

        async def envelope_handler(request: Request) -> Response:
            try:
                return await handler(request)
            except ExchangeError as exc:
                return _error(exc.status_code, exc.code, exc.message)
            except RequestValidationError as exc:
                first = exc.errors()[0]
                field = ".".join(str(p) for p in first["loc"][1:]) or "input"
                return _error(422, "VALIDATION_ERROR", f"{field}: {first['msg']}")

        return envelope_handler

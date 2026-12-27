"""Shared media storage helper (S2, OI-03)."""

from __future__ import annotations

import os
import secrets
from pathlib import Path

from app.core.security import auth_settings


def _storage_root() -> Path:
    configured = Path(os.environ.get("LOCAL_STORAGE_DIR", auth_settings.local_storage_dir))
    try:
        configured.mkdir(parents=True, exist_ok=True)
        return configured
    except OSError:
        fallback = Path("./uploads")
        fallback.mkdir(parents=True, exist_ok=True)
        return fallback


def save_bytes(data: bytes, subdir: str, ext: str) -> str:
    """Persist ``data`` under a random filename and return its relative path."""
    root = _storage_root() / subdir
    root.mkdir(parents=True, exist_ok=True)
    name = f"{secrets.token_hex(16)}{ext}"
    (root / name).write_bytes(data)
    return f"{subdir.strip('/')}/{name}"


def delete_path(rel_path: str | None) -> None:
    if not rel_path:
        return
    try:
        target = _storage_root() / rel_path.lstrip("/")
        if target.is_file():
            target.unlink()
    except OSError:
        pass


def url(path: str | None) -> str | None:
    if not path:
        return None
    base = os.environ.get("PUBLIC_STORAGE_BASE_URL", "/media").rstrip("/")
    return f"{base}/{path.lstrip('/')}"

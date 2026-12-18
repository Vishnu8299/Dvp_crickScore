import json
from pathlib import Path
from typing import Any
import firebase_admin
from firebase_admin import auth as firebase_auth, credentials
from fastapi import Header, HTTPException, status
from .config import (
    SERVER_DIR,
    get_allowed_emails,
    get_firebase_project_id,
    get_firebase_service_account_json,
)

_firebase_initialized = False


def parse_firebase_service_account(
    sa_raw: str,
    project_id: str,
) -> tuple[dict[str, Any] | str | None, str]:
    """Resolve FIREBASE_SERVICE_ACCOUNT_JSON from inline JSON text or a file path."""
    cleaned = sa_raw.strip()
    if not cleaned:
        return None, project_id

    # Handle env UIs that wrap JSON strings in outer single or double quotes
    if (
        (cleaned.startswith("'") and cleaned.endswith("'"))
        or (cleaned.startswith('"') and cleaned.endswith('"'))
    ) and cleaned[1:-1].lstrip().startswith("{"):
        cleaned = cleaned[1:-1].strip()

    if cleaned.startswith("{"):
        cert_dict = json.loads(cleaned)
        if not isinstance(cert_dict, dict):
            raise ValueError("FIREBASE_SERVICE_ACCOUNT_JSON must decode to a JSON object.")
        private_key = cert_dict.get("private_key")
        if isinstance(private_key, str) and "\\n" in private_key and "\n" not in private_key:
            cert_dict["private_key"] = private_key.replace("\\n", "\n")
        resolved_project = project_id or str(cert_dict.get("project_id") or "")
        return cert_dict, resolved_project

    sa_path = Path(cleaned)
    if not sa_path.is_absolute() and not sa_path.exists():
        sa_path = SERVER_DIR / sa_path
    if not sa_path.exists():
        raise FileNotFoundError("Firebase service account file not found.")
    return str(sa_path), project_id


def ensure_firebase_admin() -> None:
    global _firebase_initialized
    if _firebase_initialized or firebase_admin._apps:
        _firebase_initialized = True
        return

    cert_source, resolved_project = parse_firebase_service_account(
        get_firebase_service_account_json(),
        get_firebase_project_id(),
    )

    if cert_source is not None:
        cred = credentials.Certificate(cert_source)
        options = {"projectId": resolved_project} if resolved_project else None
        firebase_admin.initialize_app(cred, options)
    else:
        options = {"projectId": resolved_project} if resolved_project else None
        firebase_admin.initialize_app(options=options)

    _firebase_initialized = True


def verify_firebase_token(id_token: str) -> dict[str, Any]:
    ensure_firebase_admin()
    return firebase_auth.verify_id_token(id_token)


async def require_allowed_scorer(
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Authorization header.",
        )

    token = authorization.split(" ", 1)[1].strip()
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Empty Bearer token.",
        )

    try:
        decoded = verify_firebase_token(token)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid Firebase ID token: {exc}",
        ) from exc

    if not decoded.get("email_verified"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Verified Google email is required.",
        )

    email = str(decoded.get("email", "")).strip().lower()
    if not email or email not in get_allowed_emails():
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is not allowed to score matches.",
        )

    return decoded

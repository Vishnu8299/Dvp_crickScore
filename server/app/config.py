import os
from pathlib import Path
from typing import Any
from dotenv import load_dotenv

SERVER_DIR = Path(__file__).resolve().parent.parent
load_dotenv(SERVER_DIR / ".env")


def get_mongodb_uri() -> str:
    return os.getenv("MONGODB_URI", "mongodb://localhost:27017")


def get_mongodb_db() -> str:
    return os.getenv("MONGODB_DB", "dvppl")


def get_firebase_project_id() -> str:
    return os.getenv("FIREBASE_PROJECT_ID", "dvppl-d6eb7")


def get_firebase_service_account_json() -> str:
    return os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON", "")


def get_allowed_emails() -> set[str]:
    raw = os.getenv(
        "ALLOWED_EMAILS",
        "YOUR_EMAIL@gmail.com,MAIN_SCORER@gmail.com,BACKUP_SCORER@gmail.com",
    )
    return {email.strip().lower() for email in raw.split(",") if email.strip()}


def get_cors_origins() -> list[str]:
    raw = os.getenv("CORS_ORIGINS", "http://localhost:5173")
    origins = {
        origin.strip().rstrip("/")
        for origin in raw.split(",")
        if origin.strip()
    }
    origins.update(
        {
            "https://dvp-live-score.buzz",
            "https://www.dvp-live-score.buzz",
            "https://dvp-crick-live-score.vercel.app",
            "http://localhost:5173",
            "http://localhost:5174",
            "http://127.0.0.1:5173",
            "http://127.0.0.1:5174",
        }
    )
    return sorted(origins)


def get_safe_config_summary() -> dict[str, Any]:
    """Return startup configuration summary without exposing secrets or credentials."""
    uri = get_mongodb_uri().strip()
    if not uri:
        mongo_mode = "unset"
    elif uri.startswith("mongodb+srv://"):
        mongo_mode = "mongodb+srv"
    elif uri.startswith("mongodb://"):
        mongo_mode = "mongodb"
    else:
        mongo_mode = "custom"

    sa_raw = get_firebase_service_account_json().strip()
    if not sa_raw:
        creds_mode = "default-credentials"
    elif sa_raw.lstrip("'\"").startswith("{"):
        creds_mode = "env-json"
    else:
        creds_mode = "file-path"

    return {
        "mongodb_db": get_mongodb_db(),
        "mongodb_mode": mongo_mode,
        "firebase_project_id": get_firebase_project_id(),
        "firebase_credentials_mode": creds_mode,
        "allowed_emails_count": len(get_allowed_emails()),
        "cors_origins": get_cors_origins(),
    }

import os
import sys

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import app as api  # noqa: E402
from genai import incident_logger  # noqa: E402


@pytest.fixture
def telegram_calls(monkeypatch):
    """Records Telegram alerts instead of sending them."""
    calls = []
    monkeypatch.setattr(
        api.notifications,
        "send_telegram_alert",
        lambda message, **kwargs: calls.append(message) or {"status": "success"},
    )
    return calls


@pytest.fixture
def client(tmp_path, monkeypatch, telegram_calls):
    """API client backed by a throwaway SQLite database."""
    monkeypatch.setattr(incident_logger, "DB_PATH", str(tmp_path / "test.db"))
    incident_logger.init_db()
    return TestClient(api.app)

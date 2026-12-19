from __future__ import annotations

import importlib
import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Coverage imports the application while pytest starts, before any fixture runs.
# The engine is created at that import, so the test database URL has to be set
# here. Setting it inside the fixture is too late: the process then tries
# PostgreSQL on port 5432, which CI does not run.
_TEST_ROOT = Path(tempfile.mkdtemp(prefix="derf-tests-"))
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{_TEST_ROOT / 'test.db'}"
os.environ["MEDIA_ROOT"] = str(_TEST_ROOT / "media")
os.environ["STATIC_ROOT"] = str(_TEST_ROOT / "static")


@pytest.fixture(scope="session")
def client():
    main_module = importlib.import_module("app.main")
    with TestClient(main_module.app) as test_client:
        yield test_client

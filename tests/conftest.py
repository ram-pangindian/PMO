import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.database import init_db
from app.main import create_app


@pytest.fixture()
def client(tmp_path: Path):
    db_file = tmp_path / "test_pmo.db"
    os.environ["PMO_DB_PATH"] = str(db_file)
    init_db(db_file)
    app = create_app()
    with TestClient(app) as tc:
        yield tc
    os.environ.pop("PMO_DB_PATH", None)

import runpy
from unittest.mock import MagicMock

import uvicorn

from src.config.config import config


def test_running_the_module_starts_uvicorn_with_the_configured_port(monkeypatch):
    run = MagicMock()
    monkeypatch.setattr(uvicorn, "run", run)

    runpy.run_module("src.app", run_name="__main__")

    run.assert_called_once_with("src.app:app", host="127.0.0.1", port=config.port, reload=True)

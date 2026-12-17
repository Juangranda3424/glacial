import importlib
import sys
from unittest.mock import MagicMock

import supabase as supabase_sdk


def test_supabase_client_uses_configured_url_and_key(monkeypatch):
    fake_client = object()
    create_client = MagicMock(return_value=fake_client)
    monkeypatch.setattr(supabase_sdk, "create_client", create_client)
    sys.modules.pop("src.config.supabase", None)

    module = importlib.import_module("src.config.supabase")

    from src.config.config import config

    create_client.assert_called_once_with(config.supabase.url, config.supabase.key)
    assert module.supabase is fake_client
    sys.modules.pop("src.config.supabase", None)

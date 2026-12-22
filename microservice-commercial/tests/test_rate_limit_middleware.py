import os
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from starlette.requests import Request
from starlette.responses import JSONResponse

from src.middlewares.rate_limit_middleware import RateLimitMiddleware


def make_request(ip="127.0.0.1"):
    scope = {
        "type": "http",
        "method": "GET",
        "path": "/",
        "headers": [],
        "client": (ip, 12345) if ip is not None else None,
        "server": ("testserver", 80),
        "scheme": "http",
        "query_string": b"",
    }
    return Request(scope)


async def test_rate_limit_disabled(monkeypatch):
    monkeypatch.setenv("DISABLE_RATE_LIMIT", "true")
    mw = RateLimitMiddleware(app=None)
    request = make_request()
    call_next = AsyncMock(return_value=JSONResponse({"ok": True}))

    response = await mw.dispatch(request, call_next)

    assert response.status_code == 200
    call_next.assert_awaited_once_with(request)


async def test_rate_limit_unknown_client(monkeypatch):
    monkeypatch.delenv("DISABLE_RATE_LIMIT", raising=False)
    mw = RateLimitMiddleware(app=None, max_requests=10, window_seconds=60)
    request = make_request(ip=None)
    call_next = AsyncMock(return_value=JSONResponse({"ok": True}))

    response = await mw.dispatch(request, call_next)

    assert response.status_code == 200
    assert "unknown" in mw.requests


async def test_rate_limit_blocks_when_exceeded(monkeypatch):
    monkeypatch.delenv("DISABLE_RATE_LIMIT", raising=False)
    mw = RateLimitMiddleware(app=None, max_requests=2, window_seconds=60)
    request = make_request("1.2.3.4")
    call_next = AsyncMock(return_value=JSONResponse({"ok": True}))

    r1 = await mw.dispatch(request, call_next)
    r2 = await mw.dispatch(request, call_next)
    r3 = await mw.dispatch(request, call_next)

    assert r1.status_code == 200
    assert r2.status_code == 200
    assert r3.status_code == 429
    assert r3.body

"""Optional `SITE_REBUILD_HOOK_URL` caller.

After content saves, a prerender or CDN purge may need to run. Saves arrive in
bursts (one drag reorder writes several rows), so calls are debounced into one.
This never runs in the request path, never raises into the caller, and does
nothing at all when the env var is unset.
"""

from __future__ import annotations

import json
import logging
import threading
from urllib.request import Request, urlopen

from django.conf import settings

logger = logging.getLogger("content")

_lock = threading.Lock()
_timer: threading.Timer | None = None


def _fire() -> None:
    url = settings.SITE_REBUILD_HOOK_URL
    if not url:
        return
    payload = json.dumps({"event": "content.updated"}).encode()
    request = Request(
        url,
        data=payload,
        method="POST",
        headers={"Content-Type": "application/json", "User-Agent": "buildloop-content/1.0"},
    )
    try:
        with urlopen(request, timeout=5) as response:  # noqa: S310 - URL comes from env, not users
            logger.info("Rebuild hook responded %s", response.status)
    except Exception as exc:  # noqa: BLE001 - a hook failure must not break a save
        logger.warning("Rebuild hook failed: %s", exc)


def schedule() -> None:
    """(Re)start the debounce timer. Safe to call from any thread."""
    global _timer
    if not settings.SITE_REBUILD_HOOK_URL:
        return
    with _lock:
        if _timer is not None:
            _timer.cancel()
        _timer = threading.Timer(max(settings.SITE_REBUILD_DEBOUNCE_SECONDS, 0.1), _fire)
        _timer.daemon = True
        _timer.start()


def cancel() -> None:
    """Drop a pending call. Used by tests so a timer cannot outlive them."""
    global _timer
    with _lock:
        if _timer is not None:
            _timer.cancel()
            _timer = None

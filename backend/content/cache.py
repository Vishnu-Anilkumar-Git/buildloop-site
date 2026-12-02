"""Payload cache.

The public payload is expensive enough to be worth caching (a dozen tables and
a JSON build) but must never be stale after an admin save, so every content
signal deletes both keys. Preview payloads get their own key: they include
disabled sections and must not leak into the public response.
"""

from __future__ import annotations

from django.core.cache import cache

LIVE_KEY = "site:payload:live"
PREVIEW_KEY = "site:payload:preview"


def invalidate() -> None:
    cache.delete_many([LIVE_KEY, PREVIEW_KEY])


def get_live():
    return cache.get(LIVE_KEY)


def set_live(value, timeout: int) -> None:
    cache.set(LIVE_KEY, value, timeout)


def get_preview():
    return cache.get(PREVIEW_KEY)


def set_preview(value, timeout: int) -> None:
    cache.set(PREVIEW_KEY, value, timeout)

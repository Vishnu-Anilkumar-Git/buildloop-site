"""Safe rendering for the tiny markdown subset admins may type.

The public site never receives HTML: it receives plain text and renders it with
React's own escaping. This module exists for two reasons:

* it is the single definition of the allowed subset, used by tests, and
* it gives any other consumer (email digests, exports) a renderer that escapes
  first and only then re-introduces the handful of allowed inline tags.
"""

from __future__ import annotations

import html
import re

from .validators import validate_link

_INLINE = re.compile(
    r"(\*\*[^*]+\*\*)|(\*[^*]+\*)|(`[^`]+`)",
)
_LINK = re.compile(r"\[([^\]\n]{1,120})\]\(([^)\s]{1,500})\)")


def render_rich_text(text: str) -> str:
    """Escape everything, then apply a tiny allowlist of markdown inline styles.

    Supported: **bold**, *italic*, `code`, [label](https://link). Everything
    else stays as escaped text. Raw HTML can never survive this function.
    """
    if not text:
        return ""
    escaped = html.escape(text, quote=True)

    def link(match: re.Match[str]) -> str:
        label, href = match.group(1), match.group(2)
        try:
            safe_href = validate_link(href)
        except Exception:  # noqa: BLE001 - an unsafe link is simply dropped
            return label
        return (
            f'<a href="{html.escape(safe_href, quote=True)}" rel="noopener noreferrer nofollow">'
            f"{label}</a>"
        )

    escaped = _LINK.sub(link, escaped)

    def inline(match: re.Match[str]) -> str:
        token = match.group(0)
        if token.startswith("**"):
            return f"<strong>{token[2:-2]}</strong>"
        if token.startswith("`"):
            return f"<code>{token[1:-1]}</code>"
        return f"<em>{token[1:-1]}</em>"

    return _INLINE.sub(inline, escaped)


def plain_text(value: str) -> str:
    """Strip the markdown markers for contexts that need one clean line."""
    if not value:
        return ""
    text = _LINK.sub(lambda m: m.group(1), value)
    text = _INLINE.sub(lambda m: m.group(0).strip("*`"), text)
    return text.strip()

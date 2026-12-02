"""Input validation shared by every content model.

Two rules matter most here:

* Text is plain text (or a tiny markdown subset) and must never carry raw HTML,
  so `<script>` is rejected at the door and escaped again on output.
* Links may only be https, mailto:, tel:, wa.me, an in-page anchor or a
  root-relative path. `javascript:` and `data:` can never be stored.
"""

from __future__ import annotations

import re
from typing import Any
from urllib.parse import urlsplit

from django.core.exceptions import ValidationError

from .schema import MIN_CONTRAST_RATIO

# Raw HTML of any shape: an opening tag, a closing tag, or a comment.
_HTML_TAG = re.compile(r"<\s*/?\s*[a-zA-Z!][^>]*>?")
_SUSPICIOUS_SCHEME = re.compile(r"^\s*(javascript|data|vbscript|file|blob)\s*:", re.IGNORECASE)
# Control characters (except tab/newline) would let a value break out of an
# attribute or a JSON field in a downstream renderer.
_CONTROL_CHARS = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_HEX_COLOR = re.compile(r"^#[0-9a-fA-F]{6}$")
_ANCHOR = re.compile(r"^#[A-Za-z0-9_-]{1,64}$")
_ROOT_PATH = re.compile(r"^(/[A-Za-z0-9._~\-/]*(#[A-Za-z0-9_-]{1,64})?)?$")
_ALLOWED_SCHEMES = ("https", "mailto", "tel")


def no_html(value: str) -> str:
    """Reject raw HTML in any admin-entered text."""
    if _HTML_TAG.search(value):
        raise ValidationError("HTML is not allowed here. Use plain text.")
    if _CONTROL_CHARS.search(value):
        raise ValidationError("That text contains control characters.")
    return value


def validate_link(value: str) -> str:
    """Validate a stored link.

    Allowed: https URLs, mailto:, tel:, wa.me links, `#anchor` and `/path`.
    Everything else - including javascript:, data:, protocol-relative `//evil`
    and bare domains without a scheme - is rejected.
    """
    if value == "":
        return value
    if _CONTROL_CHARS.search(value) or any(ch.isspace() for ch in value.strip()):
        raise ValidationError("Links cannot contain spaces or control characters.")

    candidate = value.strip()
    if _SUSPICIOUS_SCHEME.match(candidate):
        raise ValidationError("Only https, mailto, tel and wa.me links are allowed.")
    if _ANCHOR.match(candidate):
        return candidate
    if candidate.startswith("/") and not candidate.startswith("//"):
        if not _ROOT_PATH.match(candidate):
            raise ValidationError("That internal link is not allowed.")
        return candidate

    parts = urlsplit(candidate)
    if parts.scheme.lower() not in _ALLOWED_SCHEMES:
        raise ValidationError("Links must start with https://, mailto:, tel: or https://wa.me/.")
    if parts.scheme.lower() == "https":
        host = (parts.hostname or "").lower()
        if not host:
            raise ValidationError("That https link has no host.")
        if host != "wa.me" and "." not in host:
            raise ValidationError("That https link has no valid host.")
    if parts.scheme.lower() in {"mailto", "tel"} and not parts.path:
        raise ValidationError("That link has no address.")
    if parts.scheme.lower() == "tel":
        if not re.fullmatch(r"\+?[0-9()\-.\s]{3,32}", parts.path):
            raise ValidationError("That phone link is not a valid number.")
    if ".." in parts.path:
        raise ValidationError("That link is not allowed.")
    return candidate


def validate_hex_colour(value: str) -> str:
    if not _HEX_COLOR.match(value or ""):
        raise ValidationError("Use a six-digit hex colour such as #ff7a45.")
    return value


def _channel(value: int) -> float:
    srgb = value / 255
    return srgb / 12.92 if srgb <= 0.04045 else ((srgb + 0.055) / 1.055) ** 2.4


def relative_luminance(hex_colour: str) -> float:
    value = validate_hex_colour(hex_colour)
    r, g, b = (int(value[i : i + 2], 16) for i in (1, 3, 5))
    return 0.2126 * _channel(r) + 0.7152 * _channel(g) + 0.0722 * _channel(b)


def contrast_ratio(background: str, foreground: str) -> float:
    """WCAG 2.1 contrast ratio between two hex colours (1.0 - 21.0)."""
    a = relative_luminance(background)
    b = relative_luminance(foreground)
    lighter, darker = max(a, b), min(a, b)
    return round((lighter + 0.05) / (darker + 0.05), 2)


PAGE_BACKGROUND = "#0b0908"


def check_brand_contrast(primary: str, accent: str) -> list[str]:
    """Return human-readable failures for a brand colour pair, if any.

    Both colours are used as text on the page background in the template (the
    eyebrow labels and the highlighted headline word), so both must clear AA.
    """
    problems: list[str] = []
    for label, colour in (("Primary", primary), ("Accent", accent)):
        try:
            ratio = contrast_ratio(PAGE_BACKGROUND, colour)
        except ValidationError:
            problems.append(f"{label} colour must be a six-digit hex value such as #ff7a45.")
            continue
        if ratio < MIN_CONTRAST_RATIO:
            problems.append(
                f"{label} colour {colour} only reaches {ratio}:1 against the page background; "
                f"WCAG AA needs {MIN_CONTRAST_RATIO}:1. Pick a lighter colour."
            )
    if primary.lower() == accent.lower():
        problems.append("Primary and accent must be different colours.")
    return problems


def contrast_report(primary: str, accent: str) -> dict[str, Any]:
    """Non-blocking report used by the admin's live contrast check."""
    def safe(colour: str) -> dict[str, Any]:
        try:
            return {"colour": colour, "ratio": contrast_ratio(PAGE_BACKGROUND, colour), "valid": True}
        except ValidationError:
            return {"colour": colour, "ratio": 0, "valid": False}

    return {
        "page_background": PAGE_BACKGROUND,
        "minimum_ratio": MIN_CONTRAST_RATIO,
        "primary": safe(primary),
        "accent": safe(accent),
        "problems": check_brand_contrast(primary, accent),
    }


ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
ALLOWED_IMAGE_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
_SAFE_FILENAME = re.compile(r"[^A-Za-z0-9._-]+")


def safe_upload_name(original: str) -> str:
    """Return a safe, unique filename for an upload.

    The extension is taken from an allowlist; SVG is deliberately unsupported
    because an SVG can carry script.
    """
    import uuid
    from pathlib import PurePath

    suffix = PurePath(original or "").suffix.lower()
    if suffix not in ALLOWED_IMAGE_EXTENSIONS:
        raise ValidationError("Only JPG, PNG, WebP or GIF images are allowed.")
    stem = _SAFE_FILENAME.sub("-", PurePath(original).stem)[:48].strip(".-") or "image"
    return f"{stem}-{uuid.uuid4().hex[:12]}{suffix}"


def validate_image_upload(upload: Any, max_bytes: int) -> Any:
    """Validate type, size and that the bytes really decode as an image."""
    from PIL import Image, UnidentifiedImageError

    content_type = getattr(upload, "content_type", "")
    if content_type not in ALLOWED_IMAGE_CONTENT_TYPES:
        raise ValidationError("Only JPG, PNG, WebP or GIF images are allowed.")
    size = getattr(upload, "size", 0)
    if size <= 0:
        raise ValidationError("That file is empty.")
    if size > max_bytes:
        raise ValidationError(f"Images must be smaller than {max_bytes // (1024 * 1024)}MB.")
    try:
        upload.seek(0)
        image = Image.open(upload)
        image.verify()
        if image.format and image.format.lower() not in {"jpeg", "png", "webp", "gif"}:
            raise ValidationError("Only JPG, PNG, WebP or GIF images are allowed.")
    except UnidentifiedImageError as exc:
        raise ValidationError("That file is not a readable image.") from exc
    finally:
        upload.seek(0)
    return upload

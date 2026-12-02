"""Short-lived signed preview tokens.

An admin asks the API for a token, then opens the public site with
`/?preview=<token>`. The site forwards it to `/api/v1/site/`, which then also
returns disabled sections, each marked `"disabled": true`.

Tokens are signed with the project secret, carry the issuing user, and expire
after `settings.PREVIEW_TOKEN_TTL` seconds (15 minutes by default). They are
read-only: a preview token cannot write anything.
"""

from __future__ import annotations

from django.conf import settings
from django.core import signing
from django.core.signing import BadSignature, SignatureExpired

SALT = "buildloop.preview"
MAX_TOKEN_LENGTH = 512


def make_preview_token(user=None) -> dict[str, object]:
    payload = {"purpose": "preview", "uid": getattr(user, "pk", None)}
    token = signing.dumps(payload, salt=SALT)
    return {"token": token, "expires_in": settings.PREVIEW_TOKEN_TTL}


def is_valid_preview_token(token: str | None) -> bool:
    if not token or len(token) > MAX_TOKEN_LENGTH:
        return False
    try:
        data = signing.loads(token, salt=SALT, max_age=settings.PREVIEW_TOKEN_TTL)
    except (BadSignature, SignatureExpired):
        return False
    return isinstance(data, dict) and data.get("purpose") == "preview"

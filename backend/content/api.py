"""Shared API plumbing: error shapes, login throttling, origin checks."""

from __future__ import annotations

import logging

from django.conf import settings
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError
from rest_framework import status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import exception_handler
from rest_framework_simplejwt.views import TokenObtainPairView

from .serializers import format_validation_error

logger = logging.getLogger("content")


def api_exception_handler(exc, context):
    """Return `{error, fields}` for every failure, never an HTML page."""
    if isinstance(exc, DjangoValidationError):
        fields = format_validation_error(exc)
        return Response(
            {"error": "Please fix the highlighted fields.", "fields": fields},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if isinstance(exc, IntegrityError):
        logger.warning("Integrity error: %s", exc)
        return Response(
            {"error": "That change conflicts with existing data."},
            status=status.HTTP_409_CONFLICT,
        )

    response = exception_handler(exc, context)
    if response is None:
        return None
    data = response.data
    if isinstance(data, dict) and "detail" in data and "error" not in data:
        response.data = {"error": str(data["detail"])}
    elif isinstance(data, dict) and "error" not in data:
        response.data = {"error": "Please fix the highlighted fields.", "fields": data}
    return response


class LoginThrottledTokenView(TokenObtainPairView):
    """JWT login, rate limited and restricted to staff accounts."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        if response.status_code == 200:
            from django.contrib.auth import get_user_model

            username = (request.data or {}).get("username", "")
            user = get_user_model().objects.filter(username=username).first()
            if user is None or not user.is_staff or not user.is_active:
                response.data = {"error": "This account cannot access the admin."}
                return Response(response.data, status=status.HTTP_403_FORBIDDEN)
        return response


def allowed_origins() -> set[str]:
    return {origin.rstrip("/") for origin in settings.CORS_ALLOWED_ORIGINS}


def same_origin_ok(request) -> bool:
    """Reject cross-origin writes to the public endpoints.

    The public form is served from the same origin as the API (through the
    Worker proxy), so a foreign Origin header is either a misconfiguration or
    an attempted cross-site post. No Origin at all is a server-to-server call
    and is allowed.
    """
    origin = request.headers.get("Origin")
    if not origin:
        return True
    origin = origin.rstrip("/")
    if origin in allowed_origins():
        return True
    host = request.get_host()
    if origin in {f"http://{host}", f"https://{host}"}:
        return True
    return False

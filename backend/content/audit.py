"""Audit trail and version history.

* Every content save writes an `AuditLog` row: who, what, when.
* `SiteSettings` and `HomeSection` additionally keep `Revision` snapshots of
  their text fields so the admin can restore a previous version.

The acting user is carried in a thread-local set by the admin API; writes made
from a management command or a test have no actor, which is recorded as null
rather than guessed.
"""

from __future__ import annotations

import threading
from datetime import date, datetime, time
from decimal import Decimal
from typing import Any

from django.db import models

_local = threading.local()

REVISION_MODELS = {"sitesettings", "homesection"}


def set_current_user(user: Any) -> None:
    _local.user = user


def get_current_user() -> Any:
    return getattr(_local, "user", None)


def clear_current_user() -> None:
    _local.user = None


def _is_text_field(field: models.Field) -> bool:
    if isinstance(field, models.ImageField):
        return False
    return isinstance(
        field,
        (
            models.CharField,
            models.TextField,
            models.EmailField,
            models.BooleanField,
            models.IntegerField,
            models.DecimalField,
            models.DateTimeField,
        ),
    )


def revision_field_names(instance: models.Model) -> list[str]:
    return [
        field.name
        for field in instance._meta.concrete_fields
        if _is_text_field(field) and field.name not in {"created_at", "updated_at"}
    ]


def json_safe(value: Any) -> Any:
    """Coerce a field value into something JSONField can store."""
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    if isinstance(value, Decimal):
        return str(value)
    if isinstance(value, (datetime, date, time)):
        return value.isoformat()
    if hasattr(value, "name"):
        return str(value.name or "")
    return str(value)


def snapshot(instance: models.Model) -> dict[str, Any]:
    return {name: json_safe(getattr(instance, name)) for name in revision_field_names(instance)}


def record_revision(instance: models.Model, reason: str = "save") -> None:
    from .models import Revision

    if instance._meta.model_name not in REVISION_MODELS:
        return
    data = snapshot(instance)
    if not data:
        return
    previous = (
        Revision.objects.filter(model_label=instance._meta.model_name, object_id=str(instance.pk))
        .order_by("-created_at")
        .first()
    )
    if previous and previous.snapshot == data:
        return  # nothing changed, do not fill the history with duplicates
    Revision.objects.create(
        model_label=instance._meta.model_name,
        object_id=str(instance.pk),
        object_repr=str(instance)[:200],
        snapshot=data,
        reason=reason,
        created_by=get_current_user() if getattr(get_current_user(), "pk", None) else None,
    )


def restore_revision(revision) -> models.Model:
    """Apply a snapshot back onto its row and save (which records a new revision)."""
    from django.apps import apps
    from django.core.exceptions import ValidationError

    model_choices = {
        "sitesettings": "content.SiteSettings",
        "homesection": "content.HomeSection",
    }
    label = model_choices.get(revision.model_label)
    if label is None:
        raise ValidationError("This record type cannot be restored.")
    model = apps.get_model(label)
    instance = model.objects.filter(pk=revision.object_id).first()
    if instance is None:
        raise ValidationError("The original record no longer exists.")
    for name, value in revision.snapshot.items():
        if name in revision_field_names(instance):
            setattr(instance, name, value)
    instance.full_clean()
    instance.save()
    return instance

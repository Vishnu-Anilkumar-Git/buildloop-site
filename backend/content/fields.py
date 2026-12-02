"""Field helpers so every content column carries the same safety rules."""

from __future__ import annotations

from django.db import models

from .validators import no_html, validate_hex_colour, validate_link


class SafeCharField(models.CharField):
    """A CharField that refuses raw HTML."""

    def __init__(self, *args, **kwargs):
        kwargs.setdefault("validators", [])
        kwargs["validators"] = [*kwargs["validators"], no_html]
        super().__init__(*args, **kwargs)


class SafeTextField(models.TextField):
    """A TextField that refuses raw HTML."""

    def __init__(self, *args, **kwargs):
        kwargs.setdefault("validators", [])
        kwargs["validators"] = [*kwargs["validators"], no_html]
        super().__init__(*args, **kwargs)


class LinkField(models.CharField):
    """A CharField restricted to https / mailto / tel / wa.me / #anchor / path."""

    def __init__(self, *args, **kwargs):
        kwargs.setdefault("max_length", 500)
        kwargs.setdefault("blank", True)
        kwargs.setdefault("validators", [])
        kwargs["validators"] = [*kwargs["validators"], validate_link]
        super().__init__(*args, **kwargs)


class HexColourField(models.CharField):
    def __init__(self, *args, **kwargs):
        kwargs.setdefault("max_length", 7)
        kwargs.setdefault("validators", [])
        kwargs["validators"] = [*kwargs["validators"], validate_hex_colour]
        super().__init__(*args, **kwargs)

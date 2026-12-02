from django.apps import AppConfig


class ContentConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "content"
    verbose_name = "Site content"

    def ready(self) -> None:  # pragma: no cover - signal wiring
        from . import signals  # noqa: F401

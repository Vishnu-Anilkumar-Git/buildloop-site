"""Write the public site payload to a static JSON file.

GitHub Pages has no Django process, so the deployable build needs a copy of the
content. This command writes the same document `GET /api/v1/site/` returns into
the site's `public/` directory; Vite copies it into the build and
`src/lib/site.ts` reads it when the API is unreachable and the build sets
`VITE_STATIC_SITE=1`.

Re-run it after editing content with the admin, then commit the file:

    cd backend && .venv/Scripts/python.exe manage.py export_site
"""

from __future__ import annotations

import json
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand

from content.payload import build_payload


class Command(BaseCommand):
    help = "Write the live payload to public/site.json for static hosting."

    def add_arguments(self, parser):
        parser.add_argument(
            "--output",
            default=str(settings.BASE_DIR.parent / "public" / "site.json"),
            help="Where to write the snapshot (default: <repo>/public/site.json).",
        )

    def handle(self, *args, **options):
        payload = build_payload(preview=False)
        target = Path(options["output"])
        target.parent.mkdir(parents=True, exist_ok=True)
        body = json.dumps(payload, indent=2, ensure_ascii=False) + "\n"
        target.write_text(body, encoding="utf-8")

        if "/media/" in body:
            self.stderr.write(
                self.style.WARNING(
                    "The payload references uploaded media under /media/. A static host "
                    "cannot serve those files: set the API origin in the media URLs or "
                    "replace the uploads before publishing."
                )
            )

        keys = ", ".join(section["key"] for section in payload["sections"])
        self.stdout.write(self.style.SUCCESS(f"Wrote {target} ({keys})"))

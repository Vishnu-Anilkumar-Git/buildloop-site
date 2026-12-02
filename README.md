# BuildLoop home page + content admin

The BuildLoop home page is a data-driven version of the SaaS landing template.
Every visible string, image, link and number comes from the database; the admin
panel edits it; the public site renders it. The template's markup, classes,
spacing, fonts and animations are kept. Sections without honest content
(Clients, Metrics, Testimonials) stay out of the payload until real rows exist.

Three parts, two commands:

| Part | What | Runs on |
| --- | --- | --- |
| `backend/` | Django + DRF content service, JWT auth, audit log, revisions, preview tokens | Python 3.12+ |
| `admin/` | React admin SPA (config-driven `ResourcePage`) | Node, port 5174 |
| `src/` | Public site (Vite + React + Hono Worker) | Vite dev server, port 5173 |

## Run it

```sh
# 1. Content service (terminal 1)
cd backend
python -m venv .venv                       # once
.venv/Scripts/python.exe -m pip install -r requirements.txt
.venv/Scripts/python.exe manage.py migrate
.venv/Scripts/python.exe manage.py seed_company   # add --reset to replace old copy
.venv/Scripts/python.exe manage.py createsuperuser   # the account you will log in with
.venv/Scripts/python.exe manage.py runserver 127.0.0.1:8000

# 2. Public site (terminal 2)
npm install
npm run dev                                # http://127.0.0.1:5173 (plain Vite + API proxy)
npm run dev:worker                         # optional: same page through workerd

# 3. Admin (terminal 3)
cd admin
npm install
npm run dev                                # http://127.0.0.1:5174
```

In development Vite proxies `/api/v1/*` and `/media/*` to Django, so the
browser only ever talks to one origin and there is no CORS in the way. The
built Worker does the same through `API_ORIGIN` (see `wrangler.jsonc`, default
`http://127.0.0.1:8000`). The admin SPA has its own Vite proxy for the same
reason.

## What is editable where

| Admin screen | Models |
| --- | --- |
| Home page | `HomeSection`, `SectionMicrocopy`, and the item tables per block |
| Brand & theme | `SiteSettings` (identity, brand colours, font, SEO defaults, announcement) |
| Header & footer | `SiteSettings` header buttons + `NavItem`, `FooterColumn`, `FooterLink`, `SocialLink` |
| Floating buttons & chatbot | `SiteSettings` WhatsApp/chat + `SuggestedQuestion` |
| Forms | `ContactFormSettings`, `ContactFormField` |
| Page SEO | `PageSEO` |
| Leads / Chat logs | `Lead`, `ChatLog` |
| Audit log | `AuditLog` (read only), revisions restore inside the section editor |

Section keys are fixed (`header`, `hero`, `clients`, `services`, `work`,
`process`, `security`, `showcase`, `metrics`, `testimonials`, `pricing`, `faq`,
`cta`, `footer`) and declared in `backend/content/schema.py`. That file also
defines each block's layout variants, backgrounds, copy limits and microcopy
keys, and the admin UI reads it from `GET /api/v1/admin/schema/`.

The page order shipped by the seed is Hero, Services, Work, Process, Secure by
default, Pricing, FAQ, CTA. Testimonials appear only once a quote is visible
*and* its permission is confirmed. Clients, Metrics and the template's Showcase
block are seeded switched off.

## How content reaches the page

1. Admin saves → DRF validates (`full_clean`), writes an `AuditLog` row, keeps
   a `Revision` snapshot for `SiteSettings` and `HomeSection`, clears the
   payload cache and schedules the optional rebuild hook.
2. `GET /api/v1/site/` builds one ordered document: enabled sections with
   their items. Empty blocks are left out. Cached for 300s, invalidated on
   every save, and re-fetched by the browser at runtime, so a change appears
   without a rebuild.
3. The site iterates `sections` and renders a component per key. Disabled,
   empty and unknown keys render nothing.

### Preview

`POST /api/v1/admin/preview-token/` returns a signed link valid for 15 minutes.
Opening it loads the same page with `?preview=…`, which also returns disabled
sections, flagged `disabled: true`, plus a small "preview" badge. Preview
responses are `Cache-Control: private, no-store`.

## Environment

| Variable | Used by | Default |
| --- | --- | --- |
| `DJANGO_SECRET_KEY` | backend | dev-only placeholder — change before deploying |
| `DJANGO_DEBUG` | backend | `true` |
| `DJANGO_ALLOWED_HOSTS` | backend | `127.0.0.1,localhost,testserver` |
| `CORS_ALLOWED_ORIGINS` | backend | the two Vite ports |
| `PUBLIC_SITE_URL` | backend (preview links) | `http://127.0.0.1:5173` |
| `PREVIEW_TOKEN_TTL` | backend | `900` seconds |
| `SITE_PAYLOAD_CACHE_SECONDS` | backend | `300` |
| `SITE_REBUILD_HOOK_URL` | backend | unset — no call is made |
| `MAX_UPLOAD_BYTES` | backend | `2097152` (2MB) |
| `API_ORIGIN` | Worker | `http://127.0.0.1:8000` |

`SITE_REBUILD_HOOK_URL` is called with `POST {"event":"content.updated"}`,
debounced by `SITE_REBUILD_DEBOUNCE_SECONDS` (default 3). It is optional: the
page is live-fetched, so it is only useful if you also run a prerender or a CDN.

## Tests

```sh
cd backend && .venv/Scripts/python.exe manage.py test    # 73 API/model tests
npm run typecheck && npm run build                       # public site
bun test tests                                           # Worker proxy contract
cd admin && npm run typecheck && npm run build            # admin SPA
```

`audit/` holds the before/after Chromium screenshots and the Lighthouse JSON
used for the UI pass. `audit/shoot.mjs` re-captures them at 375, 768, 1280 and
1536px against a running site (`BASE=http://127.0.0.1:5180 bun audit/shoot.mjs after`).

## Input rules

- Text is plain text or a tiny markdown subset (`**bold**`, `*italic*`,
  `` `code` ``, `[label](https://…)`). Raw HTML is rejected on save and escaped
  again on output; the site never uses `dangerouslySetInnerHTML`.
- Links must be `https:`, `mailto:`, `tel:`, `wa.me`, `#anchor` or `/path`.
  `javascript:`, `data:` and protocol-relative links are rejected.
- Uploads: JPG, PNG, WebP or GIF, 2MB, re-encoded-name on save, verified by
  Pillow. SVG is rejected outright because it can carry script.
- Brand colours are refused below 4.5:1 contrast against the page background.

## Deploying

`deploy.json` deploys the Vite build (assets + Worker) with Freebuff Sites. The
Django service cannot run on Sites: host it anywhere Python runs, then set the
Worker's `API_ORIGIN` to that origin. If `API_ORIGIN` is unset or unreachable
the API answers 503/502 and the page shows its error state rather than an empty
shell.

### GitHub Pages

`.github/workflows/pages.yml` publishes the static build to
`https://<owner>.github.io/buildloop-site/` on every push to `main` (and on
manual dispatch). Pages only serves files, so the site runs from a **content
snapshot** instead of the API:

1. `cd backend && .venv/Scripts/python.exe manage.py export_site` writes the
   live payload to `public/site.json`. Commit it after content changes; the
   command warns if the payload points at uploaded `/media/` files, which a
   static host cannot serve.
2. The workflow sets `VITE_STATIC_SITE=1`, so `src/lib/site.ts` falls back to
   `site.json` when `/api/v1/site/` is missing. Preview links still need the API.
3. `PAGES_BASE_NAME=<repo>` builds with the `/buildloop-site/` base and skips
   the Worker, which Pages could not run anyway.

Build the same artifact locally:

```sh
PAGES_BASE_NAME=buildloop-site VITE_STATIC_SITE=1 npm run build
```

What a Pages copy cannot do: the closing form posts to `/api/v1/leads/` and the
chat to `/api/v1/chat/`, and the admin SPA needs the Django service. For a
fully live site, deploy the backend where Python runs (plus a Worker with
`API_ORIGIN` set) and use that origin instead.

## Honest content

`seed_company` writes BuildLoop's own copy, idempotently. It seeds **no client
logos, no metrics, no testimonials and no prices**, because the site cannot yet
prove those facts:

- Work rows are real layout samples and carry `is_sample=True`, which renders
the "Sample project" badge. Replace or add real projects in the admin.
- All three pricing packages use `price_on_request=True` and render "Scoped
  with you" instead of a number. Turn the flag off once real prices exist;
  the monthly/yearly toggle then appears automatically.
- Clients, Metrics and Showcase are `enabled=False`; the values are not hidden
  in code. Add real rows and switch the block on to publish them.

`manage.py seed_company --reset` clears the content tables (not leads, users or
audit history) before seeding, which is how the template's placeholder copy was
replaced. `--force` updates matching rows in place.

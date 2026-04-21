# Backend API

Flask API for Smart Image File Organizer, including mobile-friendly versioned endpoints.

## Filename generation behavior

The backend filename generator now:

- prioritizes unique object labels by highest confidence,
- uses scene-derived location terms for `with_location` template output,
- avoids duplicate tokens in detailed names.

Examples:

- `chair` in `indoor` scene -> `chair_in_indoors`
- duplicate `cake` detections in `food` scene -> `cake_food`

## Run locally

```bash
source .venv/bin/activate
python -m pip install -r backend/requirements.txt
python backend/app.py
```

Default port: `10034` (override with `PORT`).

## API routes

Versioned (`/api/v1`) and compatibility (`/api`) routes are both available:

- `GET /api/v1/health`
- `GET /api/v1/ready`
- `POST /api/v1/analyze`
- `POST /api/v1/analyze-upload`
- `POST /api/v1/organize/preview`
- `POST /api/v1/organize/preview-upload`
- `POST /api/v1/organize/apply`

## Environment variables

- `PORT` - HTTP port (default `10034`)
- `FLASK_DEBUG` - `true`/`false` (default `true`)
- `CORS_ORIGINS` - comma-separated origins or `*`
- `MAX_UPLOAD_BYTES` - request payload cap (default `20971520`, 20MB)

## Tests

From repo root:

```bash
python -m pytest backend/tests -q
```

The test suite includes `backend/tests/test_filename_generator.py` for key filename generation scenarios.

## Production deployment

Use gunicorn:

```bash
gunicorn -w 2 -b 0.0.0.0:${PORT:-10034} backend.wsgi:app
```

For hosted mobile usage, set `CORS_ORIGINS` to your app/web origins and keep `MAX_UPLOAD_BYTES` appropriate for image uploads.

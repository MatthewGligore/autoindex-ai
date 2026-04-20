# Backend API

Flask API for Smart Image File Organizer, including mobile-friendly versioned endpoints.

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

## Production deployment

Use gunicorn:

```bash
gunicorn -w 2 -b 0.0.0.0:${PORT:-10034} backend.wsgi:app
```

For hosted mobile usage, set `CORS_ORIGINS` to your app/web origins and keep `MAX_UPLOAD_BYTES` appropriate for image uploads.

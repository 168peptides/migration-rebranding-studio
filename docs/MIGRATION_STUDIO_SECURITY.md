# Migration Studio Security

- **Authentication**: All `/api/*` endpoints (except `/api/health` and `/api/auth/login`) require an authenticated `HttpOnly`, `SameSite=Strict` HMAC-SHA256 signed session cookie.
- **Rate Limiting**: Built-in IP rate limiting protects login and API routes.
- **Secret Isolation**: Credentials are read from environment variables or `.cursor/secrets/secrets.local.json` (gitignored). `redactObject()` masks any key containing `password`, `token`, `secret`, `apikey`, `cookie`, or `authorization` before writing job logs.
- **No Project Data in Repo**: `.gitignore` excludes `.studio-data/`, `projects/*/output/`, `projects/*/exports/`, and `projects/*/archive/`.

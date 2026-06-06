# Tetris

A clean, zero-dependency Tetris game built with vanilla HTML/CSS/JS, served by nginx in a Docker container.

## Play locally

```bash
docker run -p 8080:80 benjaminnourinigjeh/tetris
```

Then open http://localhost:8080

## Controls

| Key | Action |
|-----|--------|
| ← → | Move left / right |
| ↑ | Rotate |
| ↓ | Soft drop |
| Space | Hard drop |
| P | Pause |

## Scoring

| Lines cleared | Points (× level) |
|---------------|------------------|
| 1 | 100 |
| 2 | 300 |
| 3 | 500 |
| 4 (Tetris!) | 800 |

Hard drop: +2 pts per cell. Level increases every 10 lines. Speed increases with level.

## Development

```bash
# Serve locally (no build needed)
npx serve .

# Build Docker image
docker build -t tetris .

# Run container
docker run -p 8080:80 tetris
```

## CI/CD

GitHub Actions pipeline (`.github/workflows/ci.yml`):

1. **Lint** — HTML5 validation + Hadolint Dockerfile linting
2. **Build** — Docker Buildx with GHA layer cache + smoke test
3. **Scan** — Trivy CVE scan (blocks on CRITICAL/HIGH)
4. **Push** — Multi-arch image (amd64 + arm64) to Docker Hub

Triggers:
- Every push / PR to `main` runs lint → build → scan
- Pushes to `main` and `v*.*.*` tags additionally push to Docker Hub

### Required GitHub Secrets

| Secret | Value |
|--------|-------|
| `DOCKERHUB_USERNAME` | Your Docker Hub username |
| `DOCKERHUB_TOKEN` | Docker Hub access token (read/write) |

# TransitHub Setup Guide

## Prerequisites

- **Docker & Docker Compose** (recommended for full PostgreSQL 15 + PostGIS stack)
- **Local Development (without Docker)**: Python 3.11+, Node.js 20+, npm 10+

## Option 1: Docker Compose (Zero Manual Steps)

```bash
cd transithub
cp .env.example .env
docker compose up --build
```

Docker Compose starts:
1. `db`: `postgis/postgis:15-3.4` with healthcheck
2. `backend`: Runs `alembic upgrade head`, seeds Hyderabad data, and serves FastAPI at `http://localhost:8000`
3. `frontend`: Builds the Vite bundle and serves via Nginx at `http://localhost:3000`

## Option 2: Local Setup Without Docker

### Backend
```bash
cd transithub/backend
python -m venv .venv
# Windows: .venv\Scripts\activate | macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
By default, if `DATABASE_URL` is not set to PostgreSQL, the backend uses local SQLite (`transithub_dev.db`), auto-creates tables, seeds Hyderabad data, and starts the 3-second bus simulation.

### Frontend
```bash
cd transithub/frontend
npm install
npm run dev
```
Open `http://localhost:3000`.

## Running Tests

### Backend (`pytest` + `ruff`)
```bash
cd transithub/backend
pytest -v --cov=app/services --cov-report=term-missing
ruff check app tests
```

### Frontend (`Vitest` + `tsc`)
```bash
cd transithub/frontend
npm test
npm run build
```

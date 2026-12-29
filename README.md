# TaskMind AI

Task and note management with an AI assistant.

**Live app:** https://taskmind-ai-phi.vercel.app (the free server can take a minute to wake)

To deploy your own copy, see [DEPLOYMENT.md](DEPLOYMENT.md).

| Part | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Backend | Python, FastAPI, SQLAlchemy, Alembic |
| Database | PostgreSQL |
| AI | Google Gemini API, called only from the backend |

## Architecture

```mermaid
flowchart LR
  A["React app<br/>Vercel"] <-->|"JSON and SSE, login token"| B["FastAPI backend<br/>Render"]
  B <-->|SQL| C[("PostgreSQL<br/>Neon")]
  B <-->|JSON| D["Gemini API<br/>Google"]
```

The browser never talks to the database or Gemini directly, so their credentials stay on the
server.

## Run it locally

You need Python 3.12 or 3.13, Node.js 22 or newer, and a PostgreSQL connection string.

### 1. Database

In your Neon project, create two databases: `taskmind` for the app and `taskmind_test` for
the tests. **The tests delete everything in `taskmind_test`.**

### 2. Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate           # Windows
source .venv/bin/activate        # macOS / Linux
pip install -r requirements-dev.txt
```

Copy `.env.example` to `.env` and fill in the values. Then:

```bash
python -m alembic upgrade head              # create the tables
python -m uvicorn app.main:app --reload     # start on http://localhost:8000
```

API documentation: http://localhost:8000/docs. To try it there, run `POST /api/auth/register`,
copy the `access_token` from the reply, click **Authorize** and paste it.

To check your Gemini key with 5 real requests:

```bash
python -m scripts.check_gemini
```

### 3. Frontend

In a second terminal:

```bash
cd frontend
npm ci
npm run dev                      # start on http://localhost:5173
```

The default API address works locally. To change it, copy `.env.example` to `.env`.

## Checks

```bash
# in backend/
python -m pytest
python -m ruff check .

# in frontend/
npm run lint
npm run build                    # includes the TypeScript check
```

GitHub runs the same checks on every push (`.github/workflows/tests.yml`).
After deploying, run **Live check** from the Actions tab, or
`python -m scripts.check_live API_ADDRESS APP_ADDRESS` in `backend/`, to test the live app.

The AI tests use a local stand-in for Google's server, so they need no key and use no quota.
They prove how the app handles answers and failures, not how good Gemini's answers are.

## Frontend structure

| Folder (in `frontend/src/`) | Job |
|---|---|
| `pages/` | One file per screen |
| `components/` | Reusable pieces. `ui/` holds buttons, fields and dialogs |
| `services/` | One function per API endpoint |
| `lib/api.ts` | The only file that sends requests: token, errors, timeouts, streaming |
| `context/` | State shared by many screens: login, theme, chat, messages |
| `hooks/` | `useResource` loads data, `useAction` runs a button's request |

## Backend structure

| Folder | Job |
|---|---|
| `routers/` | URLs: receive a request, call a service, return the result |
| `schemas/` | What requests and responses may contain |
| `services/` | The actual logic. `gemini.py` is the only file that talks to Google |
| `models/` | Database tables |
| `core/` | Settings, login security, error format |

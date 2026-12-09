# BrokerFlow

BrokerFlow is a real-estate buyer relationship management app. It combines a React web interface with a FastAPI service and MongoDB persistence for buyer profiles, pipeline stages, property visits, visit feedback, follow-up reminders, and buyer activity timelines. The dashboard aggregates current records, and an optional Broker Assistant summarizes recorded CRM data.

The repository contains a separate frontend and backend. No deployment configuration is included; this guide covers local development and demonstration.

## Features

- Buyer directory, search/filtering, profile editing, and pipeline stage management.
- Seven-stage buyer pipeline with drag-and-drop and a keyboard-operable stage selector.
- Property visit scheduling, status changes, and feedback stored as three distinct fields: property, location, and budget feedback.
- Follow-up reminders with due dates, channels, optional visit links, and pending/completed/cancelled states.
- Buyer activity timelines assembled from persisted buyer, stage, visit, feedback, and follow-up records.
- Dashboard metrics, pipeline distribution, upcoming follow-ups, and recent visit activity from MongoDB.
- Optional Broker Assistant for requirement summaries, visit-feedback summaries, follow-up drafts, and next-action suggestions. The provider key is read only by the backend. Without it, the API returns a clearly labelled rule-based demo response.
- API and MongoDB health status in the application header.

## Architecture and technology

```text
Browser (React + Vite)
        | HTTP/JSON via Axios
        v
FastAPI (schemas, routes, services)
        | asynchronous PyMongo
        v
MongoDB

FastAPI -- optional server-side HTTP request --> AI provider
```

- **Frontend:** React 19, Vite 6, React Router, Axios, Tailwind CSS 4, Lucide React.
- **Backend:** Python 3.12+, FastAPI, Pydantic v2 and pydantic-settings, PyMongo `AsyncMongoClient`, Uvicorn.
- **Database:** MongoDB. The application uses the `buyers`, `property_visits`, `visit_feedback`, and `follow_ups` collections.
- **Tests:** pytest and FastAPI TestClient. Frontend build uses Vite.

## Project structure

```text
BrokerFlow/
├── client/
│   ├── .env.example          # Frontend environment template
│   ├── src/
│   │   ├── components/       # Forms, badges, navigation, timeline, feedback UI
│   │   ├── layouts/          # Main application shell
│   │   ├── pages/             # Dashboard, buyers, pipeline, visits, follow-ups, assistant
│   │   ├── services/          # Axios API client and resource calls
│   │   ├── App.jsx            # Client-side routes
│   │   └── index.css
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── server/
│   ├── .env.example          # Backend environment template
│   ├── app/
│   │   ├── core/              # Settings and MongoDB lifecycle/dependency
│   │   ├── models/            # Collection names and Mongo document helpers
│   │   ├── routes/            # FastAPI endpoints
│   │   ├── schemas/           # Pydantic request and response models
│   │   ├── services/          # Database and assistant business logic
│   │   └── main.py            # FastAPI app and router registration
│   ├── tests/
│   └── requirements.txt
├── .env.example               # Combined development reference
├── .gitignore
└── README.md
```

## Prerequisites

- Python 3.12 or later and pip.
- Node.js 18 or later and npm.
- A MongoDB server reachable from the backend. You can run MongoDB locally or use a MongoDB Atlas deployment.
- Optional: an API key for the configured AI provider if you want provider-generated assistant responses.

## Environment configuration

Create local environment files from the placeholder templates. Run these commands from the repository root in PowerShell:

```powershell
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
```

Edit `server/.env` with your own MongoDB connection URI and, optionally, AI provider key. Keep real values out of source control. The `client/.env` template contains only the API base URL; never put provider credentials in frontend variables because Vite exposes `VITE_*` values to browser code.

Backend settings are loaded from environment variables and `server/.env` when starting from the `server` directory. Supported settings:

| Variable | Purpose | Example/template value |
| --- | --- | --- |
| `APP_NAME` | FastAPI title | `BrokerFlow API` |
| `APP_VERSION` | API version label | `0.1.0` |
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017` |
| `DATABASE_NAME` | MongoDB database name | `brokerflow` |
| `MONGODB_SERVER_SELECTION_TIMEOUT_MS` | Mongo selection timeout | `3000` |
| `CORS_ORIGINS` | JSON array of allowed browser origins | `["http://localhost:5173", "http://127.0.0.1:5173"]` |
| `AI_API_KEY` | Optional server-only provider key; empty selects the labelled fallback | Empty placeholder |
| `AI_MODEL` | Model sent to the provider | `gpt-4o-mini` |
| `AI_API_BASE_URL` | Provider API base URL | `https://api.openai.com/v1` |

Frontend setting:

| Variable | Purpose | Template value |
| --- | --- | --- |
| `VITE_API_URL` | FastAPI base URL used by Axios | `http://localhost:8000` |

The backend defaults `MONGODB_URI` to unset. When MongoDB is unavailable or not configured, the API starts but database-backed requests return HTTP 503; set a reachable URI for normal use.

## MongoDB setup

1. Start a local MongoDB server or create a MongoDB Atlas database.
2. Set `MONGODB_URI` in `server/.env` to the connection string. For a local default installation, use `mongodb://localhost:27017`.
3. Set `DATABASE_NAME` (the default is `brokerflow`).
4. Start the backend and open `http://localhost:8000/health`. A connected database is reported in the health response and application header.

Collections and indexes are not provisioned by a migration command in this project. MongoDB creates collections when records are first written.

## Run locally

### Backend

From the repository root, in PowerShell:

```powershell
Set-Location server
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

The backend loads `server/.env` because the process starts in `server`. The health check is at <http://localhost:8000/health>.

### Frontend

In a second terminal, from the repository root:

```powershell
Set-Location client
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally <http://localhost:5173>). Ensure `client/.env` points `VITE_API_URL` to the running FastAPI server. Restart Vite after changing its environment file.

## API documentation

With the backend running, FastAPI's interactive Swagger UI is at <http://localhost:8000/docs>. The OpenAPI schema is at <http://localhost:8000/openapi.json>.

Important route groups include:

- `GET /health`
- `/api/buyers` and buyer-specific profile and timeline routes
- `/api/visits` and visit feedback routes
- `/api/follow-ups`
- `GET /api/dashboard/analytics`
- `POST /api/assistant/chat`

Use Swagger for the exact methods, parameters, and request/response schemas.

## Tests and production build

Backend tests (PowerShell, from the repository root):

```powershell
Set-Location server
python -m pytest -q
```

Frontend production build (from the repository root):

```powershell
Set-Location client
npm run build
```

The build output is written to `client/dist/` and is ignored by Git. No frontend automated test script is currently defined in `client/package.json`.

## Demonstration workflow

1. Start MongoDB, then run the backend and frontend using the commands above. Confirm the header shows the API/database as online and check `/health`.
2. Open **Buyers > Add Buyer**. Create a buyer with contact details, budget, preferred locations, and property type. Open the buyer directory and profile to confirm the saved record.
3. Open **Pipeline** and move the buyer between stages using the selector or drag-and-drop. Return to the buyer profile to see the current stage and timeline activity.
4. From the buyer profile or **Property Visits**, schedule a visit. Update its status and open the visit details.
5. On the visit details page, submit text for Property, Location, and Budget feedback. Reopen the page to confirm all three fields were persisted and displayed separately.
6. Create a follow-up linked to the buyer and optionally the visit. Mark it completed or cancelled, or leave it pending to see it in the dashboard's upcoming follow-ups (when its due date is in the future).
7. Review the buyer profile's chronological activity timeline for recorded buyer, stage, visit, feedback, and follow-up events.
8. Open **Dashboard** to review counts, pipeline distribution, upcoming reminders, and recent visit activity. The dashboard refreshes periodically, on tab focus, or with its Refresh button.
9. Open **Broker Assistant**, select the buyer, optional visit, and one of its four tasks. With no `AI_API_KEY`, the response is explicitly labelled as a rule-based demo. With a provider key configured in the backend environment, requests are sent from FastAPI; the browser never calls the provider directly.

## Known limitations

- No authentication, authorization, user/agent ownership, or role management is implemented. Do not expose this development application publicly with real buyer data.
- There is no deployment configuration or claim of a deployed service in this repository.
- No database migration/seed command or index-management script is included.
- Dashboard updates are polling/focus-based, not push notifications or WebSockets.
- The frontend has no automated component or browser end-to-end test script; backend tests use isolated test doubles for MongoDB and do not verify a live database.
- The Broker Assistant is optional. Its fallback is rule-based and is not an AI-generated response. Provider availability, model access, and credentials are external requirements for AI mode.
- Deleting a buyer does not currently cascade-delete related visit or follow-up documents; review records before deleting buyers.

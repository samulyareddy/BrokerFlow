# BrokerFlow

Full-stack foundation for **BrokerFlow**, structured with a separate React + Vite + Tailwind CSS frontend (`client`) and a Python 3.12+ FastAPI + asynchronous PyMongo backend (`server`).

## Project Structure

```text
BrokerFlow/
├── client/                 # React + Vite + Tailwind CSS frontend
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   ├── layouts/        # Page layout shells
│   │   ├── pages/          # Route-level pages
│   │   ├── services/       # Axios API client and service modules
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── server/                 # FastAPI + Python 3.12+ backend
│   ├── app/
│   │   ├── core/           # Settings (Pydantic v2) & AsyncMongoClient setup
│   │   ├── models/         # MongoDB document models
│   │   ├── routes/         # FastAPI route handlers (GET /health)
│   │   ├── schemas/        # Pydantic v2 request/response schemas
│   │   ├── services/       # Business logic layer
│   │   └── main.py         # FastAPI app entry point
│   ├── tests/              # Pytest suite
│   └── requirements.txt
├── .env.example
├── .gitignore
└── README.md
```

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS, React Router, Axios, Lucide React
- **Backend:** Python 3.12+, FastAPI, Pydantic v2, Uvicorn, PyMongo (`AsyncMongoClient`)

## Getting Started

### 1. Environment Configuration

Copy `.env.example` to `server/.env` (and optionally `client/.env` for frontend overrides), and set your MongoDB connection values:

```env
MONGODB_URI=mongodb://localhost:27017
DATABASE_NAME=brokerflow
```

> Never commit `.env` files containing real credentials. `.env` is ignored via `.gitignore`.

### 2. Backend (`server`)

```powershell
cd server
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Verify the health endpoint (reports application and database status):

```text
GET http://localhost:8000/health
```

Run backend tests:

```powershell
pytest
```

### 3. Frontend (`client`)

```powershell
cd client
npm install
npm run dev
```

Build for production:

```powershell
npm run build
```


# Cognitia AI

Monorepo containing the application frontend and backend.

## Structure

- `frontend/` - React + Vite client
- `backend/` - Node.js + Serverless API

## Getting started

Frontend:

```bash
cd frontend
npm install
npm run dev
```

Backend:

```bash
cd backend
npm install
cp .env.example .env
npx serverless deploy
```

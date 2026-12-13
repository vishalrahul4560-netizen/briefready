# BriefReady — Source-Grounded AI Project Scoping Auditor

*Turn messy client messages into source-grounded briefs, checklists, and sign-off questions — with zero hallucinated scope.*

[![Live App](https://img.shields.io/badge/Live_App-Vercel-2563eb?style=for-the-badge&logo=vercel&logoColor=white)](https://briefready-eight-orcin.vercel.app)
[![API Docs](https://img.shields.io/badge/Swagger_API-Render-10b981?style=for-the-badge&logo=fastapi&logoColor=white)](https://briefready-api-xc39.onrender.com/docs)
[![React](https://img.shields.io/badge/React-Vite-06b6d4?style=for-the-badge&logo=react&logoColor=white)](./frontend)
[![Python](https://img.shields.io/badge/FastAPI-Pytest_Verified-f59e0b?style=for-the-badge&logo=python&logoColor=white)](./backend/tests/test_verifier.py)

---

### Live 30-Second Walkthrough

https://github.com/user-attachments/assets/2805f8a4-f73b-46d7-8df1-77a5342e0504

<details>
<summary>View Static Split-Screen Workspace Screenshot</summary>

![BriefReady Split-Screen Scoping Workspace](./screenshot.png)

</details>

## Overview

Client project requests rarely arrive as clean specifications—they arrive as rushed emails, fragmented WhatsApp threads, or vague discovery notes (e.g., *"Build a modern fintech app quickly with a clean UI"*). Standard LLM wrappers fill in the gaps by guessing tech stacks, inventing timelines, and hallucinating unrequested features.

**BriefReady** acts as a deterministic scoping auditor. Instead of guessing missing details, it separates verified client statements from ambiguous phrasing, enforces explicit `"To be confirmed"` placeholders for unstated requirements, and generates an editable brief alongside prioritized client sign-off questions.

---

## Core Architecture & Guardrails

1. **Structured Schema Extraction (FastAPI + Pydantic + Gemini API)**  
   Parses raw client messages into a strict JSON schema covering project goals, scope boundaries, deliverables, and follow-up questions, with automatic retry handling for transient API failures.
2. **Deterministic Quote Verifier**  
   Post-processes every extracted source quote in Python against the original input text. Any quote that cannot be verified in the source message is blocked before reaching the UI.
3. **Vagueness Lexicon Scanner**  
   Detects subjective or unbounded terms (such as *"modern"*, *"quickly"*, *"ASAP"*, *"super clean"*, *"premium"*, *"smoothly"*) and highlights them inline so agencies and freelancers know exactly what needs clarification.
4. **Zero-Guess `"To be confirmed"` Policy**  
   Unmentioned fields—including Target Audience, Platform & Tech Stack, Budget & Constraints, and Success Criteria—are explicitly marked `"To be confirmed"` rather than assumed.
5. **Human-in-the-Loop Split Workspace**  
   - **Left Panel:** Interactive source audit with toggleable **Confirmed Quote** (green) and **Unclear / Vague** (yellow) highlights.  
   - **Right Panel:** Inline-editable Draft Brief, Deliverables checklist, prioritized Client Questions, and one-click **Copy Client Email** / **Copy Full Brief** exports.

---

## Tech Stack

- **Frontend:** React (Vite), Tailwind CSS — deployed on **Vercel**
- **Backend:** Python, FastAPI, Pydantic, Google GenAI SDK — deployed on **Render**

---

## Local Development Setup

### 1. Backend (FastAPI)
```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
```
Create a `.env` file inside `backend/` with your key:
```env
GEMINI_API_KEY=your_google_gemini_api_key
```
Start the API server:
```bash
uvicorn main:app --reload --port 8000
```

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```

## Automated Verification Tests

Deterministic unit tests covering the verbatim quote verifier, ungrounded claim blocker, `"To be confirmed"` normalizer, vagueness lexicon scanner, and non-overlapping highlight span resolver live in `backend/tests/test_verifier.py`.

```bash
cd backend
pip install pytest
pytest -v
```

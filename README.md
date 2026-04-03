# Data Extraction API

## Description

AI-Powered Document Analysis & Extraction is a hackathon-ready document intelligence system that accepts PDF, DOCX, and image files, extracts text with OCR when needed, and returns AI-assisted summaries, entities, and sentiment in JSON format.

The project includes:

- A FastAPI backend for document parsing and Base64 API analysis
- A Next.js frontend that presents the submission portal and live demo workflow
- OCR and parsing support for scanned and native-text documents
- Flexible AI analysis using OpenAI, Gemini, or local fallback logic

## Tech Stack

- Language/Framework: Python + FastAPI, TypeScript + Next.js
- OCR: Tesseract OCR
- Parsing: PyMuPDF, pdfplumber, python-docx, Pillow
- Storage: SQLite
- AI/LLM options: OpenAI, Gemini, or local extraction fallback

## Repository Layout

```text
your-repo/
├── README.md
├── src/
│   └── main.py
├── requirements.txt
├── .env.example
├── backend/
│   └── app/
├── frontend/
│   ├── app/
│   ├── components/
│   └── .env.local.example
└── netlify.toml
```

## Setup Instructions

1. Clone the repository

```bash
git clone https://github.com/JEROME-PRAKASH-L/AI-Powered-Document-Analysis-Extraction.git
cd AI-Powered-Document-Analysis-Extraction
```

2. Install Python dependencies

```bash
pip install -r requirements.txt
```

3. Install Tesseract OCR

- Ubuntu/Debian:

```bash
sudo apt-get install tesseract-ocr
```

- Windows:
  Install Tesseract OCR and set `TESSERACT_CMD` in `.env` if it is not on `PATH`.

4. Install frontend dependencies

```bash
cd frontend
npm install
cd ..
```

5. Set environment variables

```bash
cp .env.example .env
```

Update `.env` with:

- `OPENAI_API_KEY` or `GEMINI_API_KEY`
- `API_KEY_REQUIRED=true`
- `API_KEY=sk_track2_change_me_before_deploy`
- `NEXT_PUBLIC_API_URL` for the public backend origin used by the frontend and the cURL example
- `NEXT_PUBLIC_SITE_URL` for the deployed frontend URL shown in the portal
- `NEXT_PUBLIC_GITHUB_URL` for the repository link shown in the portal
- `NEXT_PUBLIC_SUBMISSION_DEADLINE` if you want the banner copy to show a deadline

If you want a frontend-only local setup, copy `frontend/.env.local.example` to `frontend/.env.local` and keep the public URLs aligned with your deployment.

6. Run the backend

```bash
python src/main.py
```

Alternative:

```bash
uvicorn src.main:app --reload
```

7. Run the frontend

```bash
cd frontend
npm run dev
```

8. Open the app

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:8000`

## API

### Endpoint

`POST /api/document-analyze`

Legacy compatibility is also available at `POST /api/hackathon/document-analyze`.

### Authentication

All evaluator requests should include:

```text
x-api-key: YOUR_SECRET_API_KEY
```

When `API_KEY_REQUIRED=true`, requests without a valid API key are rejected.

### Request Body

```json
{
  "fileName": "sample1.pdf",
  "fileType": "pdf",
  "fileBase64": "JVBERi0xLjQKJcfsj6IKNSAwIG9iago8PC9UeXBlIC9QYWdl..."
}
```

### Success Response

```json
{
  "status": "success",
  "fileName": "sample1.pdf",
  "summary": "This document is an invoice issued by ABC Pvt Ltd to Ravi Kumar on 10 March 2026 for an amount of INR 10,000.",
  "entities": {
    "names": ["Ravi Kumar"],
    "dates": ["10 March 2026"],
    "organizations": ["ABC Pvt Ltd"],
    "amounts": ["INR 10,000"]
  },
  "sentiment": "Neutral"
}
```

### cURL Example

```bash
curl -X POST https://your-backend.example.com/api/document-analyze \
  -H "Content-Type: application/json" \
  -H "x-api-key: sk_track2_987654321" \
  -d '{
    "fileName": "sample1.pdf",
    "fileType": "pdf",
    "fileBase64": "JVBERi0xLjQKJcfsj6IKNSAwIG9iago8PC9UeXBlIC9QYWdl..."
  }'
```

## Approach

### Text Extraction Strategy

- Native PDFs are parsed with PyMuPDF and pdfplumber.
- DOCX files are parsed with python-docx.
- Images and scanned pages use Tesseract OCR.
- The pipeline keeps a single extracted text stream for downstream analysis.

### Summary Generation

- The backend sends extracted text to the configured AI provider.
- If no external AI key is available, the app falls back to local summarization logic so the pipeline still works.

### Entity Extraction

- The system extracts names, dates, organizations, monetary amounts, emails, and phone numbers.
- Extracted entities are normalized into JSON-ready arrays for evaluator review.

### Sentiment Analysis

- The analysis layer returns one of `Positive`, `Neutral`, or `Negative`.
- This is included in the same API response as the summary and entities.

## Submission Notes

- Live deployed URL must be publicly accessible.
- The API endpoint must be reachable by evaluators.
- The GitHub repository should include the files listed above.
- Hardcoded answers for known test inputs are not used in this project.
- The frontend portal reads `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_API_URL`, and `NEXT_PUBLIC_GITHUB_URL` so the submission view stays aligned with the deployed environment.

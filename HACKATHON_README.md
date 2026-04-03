# AI-Powered Document Analysis & Extraction

A full-stack intelligent document processing system that extracts, analyzes, and summarizes content from various document formats using AI/ML capabilities.

## Overview

This hackathon project provides an intelligent document analysis platform that can process PDFs, DOCX files, and images with embedded text (via OCR). The system leverages AI models to:

- **Extract Key Information**: Automatically identify and extract names, dates, organizations, email addresses, and monetary amounts
- **Generate Summaries**: Produce concise, accurate summaries of document content
- **Analyze Sentiment**: Classify document sentiment as Positive, Neutral, or Negative
- **Answer Questions**: Provide grounded, cited answers to user questions about documents
- **Preserve Layout**: Handle both structured and scanned documents with OCR support

## Tech Stack

### Backend
- **Framework**: Python 3.9+ with FastAPI
- **Document Processing**: 
  - PDFs: PyMuPDF (fitz)
  - DOCX: python-docx
  - Images: Tesseract OCR + Pillow
- **Text Analysis**: 
  - Local heuristics for entity extraction, summarization, and sentiment analysis
  - Optional AI integration: OpenAI GPT-4 or Google Gemini
- **Database**: SQLAlchemy ORM with SQLite (deployable to PostgreSQL)
- **Async Processing**: Uvicorn ASGI server
- **Dependencies**: See `backend/requirements.txt`

### Frontend
- **Framework**: Next.js 16 with TypeScript
- **Styling**: Tailwind CSS
- **State Management**: React Hooks
- **HTTP Client**: Native Fetch API
- **Icons**: Lucide React

### Deployment
- **Backend**: Fastapi on any Python-compatible server (Heroku, Railway, Render, etc.)
- **Frontend**: Netlify with `netlify.toml` configuration included

## Project Structure

```
.
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py                 # FastAPI application entry point
│   │   ├── models.py               # SQLAlchemy models for Document and QA
│   │   ├── api/
│   │   │   ├── routes/
│   │   │   │   ├── documents.py    # Standard document endpoints
│   │   │   │   └── hackathon.py    # Hackathon-specific API endpoints
│   │   ├── core/
│   │   │   ├── auth.py             # API key authentication
│   │   │   ├── config.py           # Configuration management
│   │   │   └── database.py         # Database initialization
│   │   ├── schemas/
│   │   │   └── document.py         # Pydantic models for requests/responses
│   │   └── services/
│   │       ├── ai_service.py       # AI analysis orchestration
│   │       ├── document_processor.py
│   │       ├── entity_extractor.py # NLP entity extraction
│   │       ├── file_storage.py     # File handling
│   │       └── parser_service.py   # Document text extraction
│   ├── data/                        # SQLite database (auto-created)
│   ├── uploads/                     # Temporary file storage
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   └── globals.css
│   ├── components/
│   │   ├── dashboard-shell.tsx
│   │   ├── document-detail.tsx
│   │   ├── document-list.tsx
│   │   ├── status-pill.tsx
│   │   └── upload-panel.tsx
│   ├── lib/
│   │   ├── api.ts                  # Backend API client
│   │   ├── types.ts                # Shared TypeScript types
│   │   └── utils.ts                # Utility functions
│   ├── package.json
│   ├── tsconfig.json
│   ├── tailwind.config.ts
│   └── next.config.ts
├── .env.example                     # Environment variables template
├── netlify.toml                     # Netlify frontend deployment config
└── README.md
```

## Setup Instructions

### Prerequisites
- Python 3.9+ and pip
- Node.js 18+ and npm
- Tesseract OCR (optional, for image processing)

### 1. Clone the Repository
```bash
git clone <your-repo-url>
cd <repo-directory>
```

### 2. Backend Setup

#### Create Virtual Environment
```bash
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
```

#### Install Dependencies
```bash
cd backend
pip install -r requirements.txt
```

#### Configure Environment Variables
```bash
# Copy the example file
cp .env.example ../.env

# Edit .env with your settings
# - Set AI_PROVIDER (openai, gemini, or auto)
# - Add API keys if using OpenAI or Gemini
# - Configure API_KEY for authentication (optional)
```

#### Initialize Database
```bash
# Migrations run automatically on app startup via SQLAlchemy
```

#### Run Backend Server
```bash
cd backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

The backend will be available at `http://localhost:8000`
- API documentation: `http://localhost:8000/docs` (Swagger UI)
- ReDoc: `http://localhost:8000/redoc`

### 3. Frontend Setup

#### Install Dependencies
```bash
cd frontend
npm install
```

#### Configure Environment Variables
```bash
# The frontend automatically uses the NEXT_PUBLIC_API_URL from the root .env file
# For local development, it defaults to http://localhost:8000
```

#### Run Frontend Development Server
```bash
npm run dev
```

The frontend will be available at `http://localhost:3000`

### 4. Running Both Servers

From the project root:
```bash
# Terminal 1: Backend
cd backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Terminal 2: Frontend  
cd frontend
npm run dev
```

Visit `http://localhost:3000` in your browser.

## API Endpoints

### Standard API

#### List Documents
```
GET /api/documents
Response: DocumentListItem[]
```

#### Get Document Details
```
GET /api/documents/{document_id}
Response: DocumentDetail
```

#### Upload and Process Document
```
POST /api/documents/upload
Body: multipart/form-data (file)
Response: UploadResponse { document: DocumentDetail }
```

#### Ask Question About Document
```
POST /api/documents/{document_id}/ask
Body: { "question": "string" }
Response: AskResponse { question_answer: QuestionAnswer }
```

### Hackathon API

#### Analyze Document (Base64 Input)
```
POST /api/hackathon/document-analyze
Headers: x-api-key: YOUR_API_KEY (required if API_KEY_REQUIRED=true)
Body: {
  "fileName": "sample.pdf",
  "fileType": "pdf",
  "fileBase64": "JVBERi0xLjQK..."
}

Response: {
  "status": "success",
  "fileName": "sample.pdf",
  "summary": "This document...",
  "entities": {
    "names": ["John Doe"],
    "dates": ["2026-04-02"],
    "organizations": ["Acme Inc"],
    "amounts": ["$1000"],
    "emails": ["john@example.com"],
    "phones": ["+1-555-0123"]
  },
  "sentiment": "Neutral"
}
```

## API Documentation

Complete OpenAPI/Swagger documentation is available at `/docs` when the backend is running.

Example request using cURL:
```bash
curl -X POST http://localhost:8000/api/hackathon/document-analyze \
  -H "Content-Type: application/json" \
  -H "x-api-key: sk_track2_your_api_key" \
  -d '{
    "fileName": "invoice.pdf",
    "fileType": "pdf",
    "fileBase64": "JVBERi0xLjQK..."
  }'
```

## Data Extraction Strategy

### Approach

The system uses a **hybrid approach** combining local heuristics with optional AI/ML models:

#### 1. Summary Extraction
- **Local Method**: Sentence-based ranking using TF-IDF-like scoring
- **AI Method**: Prompt OpenAI/Gemini to generate executive summaries constrained to 2-4 sentences
- **Fallback**: Always returns local heuristic result if AI fails

#### 2. Entity Extraction
- **Regex-based patterns** for emails, phones, dates, and amounts
- **Capitalization heuristics** for proper names
- **AI enrichment** (optional) to catch context-specific entities
- **Deduplication and validation** to ensure quality

#### 3. Sentiment Analysis
- **Local Method**: Positive/Negative word scoring with threshold-based classification
- **AI Method** (optional): Prompt AI models for nuanced sentiment classification
- **Returns**: Positive, Neutral, or Negative

#### 4. Keyword Extraction
- TF-IDF implementation with stopword filtering
- Ranked by relevance and frequency
- Limited to top 12 keywords per document

#### 5. OCR Integration
- Automatic detection of scanned documents
- Tesseract OCR preprocessing for image files
- Fallback to direct text extraction for native PDFs/DOCs

## Features

### Core Features
✅ Multi-format document support (PDF, DOCX, Images)  
✅ Automatic OCR for scanned documents  
✅ AI-powered summarization  
✅ Named entity extraction (names, dates, organizations, etc.)  
✅ Sentiment analysis  
✅ Question & Answer with source citations  
✅ Web UI dashboard  

### Advanced Features
✅ Async document processing  
✅ Citation-based Q&A with text excerpts  
✅ Keyword extraction and ranking  
✅ Both local heuristics and AI fallback  
✅ Flexible AI provider selection  
✅ RESTful API with Swagger documentation  
✅ Database persistence  

## Configuration

### Environment Variables

**Backend (.env)**
```
# AI Provider
AI_PROVIDER=auto              # auto, openai, or gemini
OPENAI_API_KEY=your_key       # OpenAI key (optional)
OPENAI_MODEL=gpt-4-mini       # Model selection
GEMINI_API_KEY=your_key       # Google Gemini key (optional)
GEMINI_MODEL=gemini-2.5-flash

# Processing
MAX_FILE_SIZE_MB=25
OCR_LANGUAGE=eng
TESSERACT_CMD=                # Path if not in PATH

# API Auth
API_KEY_REQUIRED=false        # Enable key-based auth
API_KEY=sk_track2_xxx         # Your API key

# CORS
CORS_ORIGINS=http://localhost:3000
```

**Frontend (.env)**
```
NEXT_PUBLIC_API_URL=http://localhost:8000
```

## Deployment

### Backend Deployment

#### Option 1: Railway.app
```bash
railway init
railway link
railway variables set OPENAI_API_KEY=xxx GEMINI_API_KEY=xxx
railway up
```

#### Option 2: Render.com
1. Push code to GitHub
2. Create new Web Service
3. Set `python -m uvicorn app.main:app --host 0.0.0.0 --port $PORT` as start command
4. Add environment variables
5. Deploy

#### Option 3: Heroku
```bash
heroku login
heroku create your-app-name
git push heroku main
```

### Frontend Deployment

#### Netlify
```bash
npm run build
netlify deploy --prod --dir=.next
```

Or configure automatic deploys via GitHub in Netlify dashboard.

## Testing

### Local Testing
```bash
# Test backend health
curl http://localhost:8000/api/health

# Test document upload
curl -X POST http://localhost:8000/api/documents/upload \
  -F "file=@sample.pdf"

# Test hackathon endpoint
curl -X POST http://localhost:8000/api/hackathon/document-analyze \
  -H "Content-Type: application/json" \
  -d @test_request.json
```

### Test Data
Sample test documents are included in the repository. Place them in a test folder and use for E2E testing.

## Performance Considerations

- **Document Processing**: Async with Celery support (scaffold available)
- **Database Indexing**: Optimized for document ID and status queries
- **Text Chunking**: Configurable chunk size (default 1400 chars) for Q&A context
- **Caching**: Frontend caches document list to reduce API calls
- **OCR**: Only used for image files, skipped for native PDFs

## Troubleshooting

### "Failed to fetch" Errors
- Ensure backend is running on correct port (8000)
- Check `NEXT_PUBLIC_API_URL` in frontend environment
- Verify CORS settings in `.env`

### ODR Installation Issues (Windows)
```bash
# Install separately, then set path
pip install pytesseract
set TESSERACT_CMD=C:\Program Files\Tesseract-OCR\tesseract.exe
```

### AI Provider Errors
- Verify API keys are correctly set in `.env`
- Check model names match provider's available models
- Fall back to local heuristics by setting `AI_PROVIDER=local` (not in schema, but auto-handled)

### Database Errors
- Delete `backend/data/documents.db` to reset
- Re-run backend to auto-initialize

## Code Review Notes

### Architecture Decisions
1. **Hybrid AI/Local Processing**: Ensures reliability even without API keys
2. **Modular Services**: Easy to swap OCR, AI, or parsing providers
3. **Type Safety**: Full TypeScript frontend with Pydantic backend validation
4. **Async Ready**: Framework supports future Celery integration for scale

### Key Implementation Files
- `app/services/ai_service.py`: Orchestrates all AI-related operations
- `app/services/entity_extractor.py`: Contains core NLP logic for local heuristics
- `frontend/lib/api.ts`: Centralized backend communication

## Score Submission Checklist

- [ ] GitHub repository public with clean commit history
- [ ] `README.md` with setup instructions and approach explanation
- [ ] `.env.example` with all required variables
- [ ] Backend running successfully on `localhost:8000`
- [ ] Frontend running successfully on `localhost:3000`
- [ ] Hackathon API endpoint `/api/hackathon/document-analyze` working
- [ ] API key authentication implemented (x-api-key header)
- [ ] All response fields present (status, fileName, summary, entities, sentiment)
- [ ] Sentiment classification working (Positive/Neutral/Negative)
- [ ] Entity extraction working (names, dates, organization, amounts, emails, phones)
- [ ] OCR support for scanned images
- [ ] Code is production-ready with proper error handling
- [ ] No hardcoded test responses or pre-mapped answers
- [ ] Deployed to public URL (backend + frontend)

## License

MIT

## Support

For issues or questions:
1. Check the README
2. Review API documentation at `/docs`
3. Check `.env.example` for configuration help
4. Review error logs in browser console or server logs

---

**Built for Hackathon | AI-Powered Document Intelligence**

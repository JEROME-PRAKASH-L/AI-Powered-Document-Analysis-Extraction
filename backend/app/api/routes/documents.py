from __future__ import annotations

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import get_settings
from app.core.database import get_db
from app.models import Document
from app.schemas.document import AskRequest, AskResponse, DocumentDetail, DocumentListItem, UploadResponse
from app.services.document_processor import DocumentProcessor

router = APIRouter(prefix="/documents", tags=["documents"])


def get_processor(settings: Settings = Depends(get_settings)) -> DocumentProcessor:
    """Lazy-load processor to avoid initialization issues at module import time."""
    return DocumentProcessor(settings)


@router.get("", response_model=list[DocumentListItem])
def list_documents(db: Session = Depends(get_db)) -> list[Document]:
    try:
        statement = select(Document).order_by(Document.created_at.desc())
        documents = list(db.execute(statement).scalars().all())
        return documents
    except Exception as exc:
        import traceback
        print(f"Error in list_documents: {exc}")
        print(traceback.format_exc())
        raise


@router.get("/{document_id}", response_model=DocumentDetail)
def get_document(document_id: str, db: Session = Depends(get_db)) -> Document:
    statement = (
        select(Document)
        .options(selectinload(Document.qa_history))
        .where(Document.id == document_id)
    )
    document = db.execute(statement).scalar_one_or_none()
    if not document:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    # Ensure qa_history is loaded
    _ = document.qa_history
    return document


@router.post("/upload", response_model=UploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    processor: DocumentProcessor = Depends(get_processor),
) -> UploadResponse:
    try:
        document = await processor.process_upload(file, db)
        return UploadResponse(document=document)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/{document_id}/ask", response_model=AskResponse)
def ask_document(
    document_id: str,
    payload: AskRequest,
    db: Session = Depends(get_db),
    processor: DocumentProcessor = Depends(get_processor),
) -> AskResponse:
    document = db.get(Document, document_id)
    if not document:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")

    question_answer = processor.answer_question(document, payload.question, db)
    return AskResponse(question_answer=question_answer)


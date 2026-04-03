from __future__ import annotations

from fastapi import HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.models import Document, QuestionAnswer
from app.services.ai_service import AIService
from app.services.file_storage import FileStorageService
from app.services.parser_service import ParserService


class DocumentProcessor:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.file_storage = FileStorageService(
            upload_dir=settings.upload_dir,
            max_file_size_mb=settings.max_file_size_mb,
            allowed_extensions=settings.allowed_extensions_set,
        )
        self.parser = ParserService(settings)
        self.ai_service = AIService(settings)

    async def process_upload(self, upload_file: UploadFile, db: Session) -> Document:
        stored_file = await self.file_storage.save_upload(upload_file)
        document = Document(
            original_name=stored_file.original_name,
            stored_name=stored_file.stored_name,
            content_type=stored_file.content_type,
            extension=stored_file.extension,
            file_size=stored_file.file_size,
            checksum=stored_file.checksum,
            processing_status="processing",
            entities={},
            keywords=[],
        )
        db.add(document)
        db.commit()
        db.refresh(document)

        try:
            parsed = self.parser.extract_text(stored_file.path, stored_file.extension)
            analysis = self.ai_service.analyze_document(stored_file.original_name, parsed.text)
            document.extracted_text = parsed.text
            document.summary = analysis.summary
            document.entities = analysis.entities
            document.keywords = analysis.keywords
            document.sentiment = analysis.sentiment
            document.page_count = parsed.page_count
            document.used_ocr = parsed.used_ocr
            document.processing_status = "completed"
            document.processing_error = None
            document.ai_provider = analysis.provider or "local"
        except Exception as exc:
            document.processing_status = "failed"
            document.processing_error = str(exc)
            document.ai_provider = None
        db.commit()
        db.refresh(document)
        return document

    def answer_question(self, document: Document, question: str, db: Session) -> QuestionAnswer:
        if document.processing_status != "completed" or not document.extracted_text:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The document is not ready for Q&A yet.",
            )

        qa_result = self.ai_service.answer_question(document.original_name, document.extracted_text, question)
        qa_record = QuestionAnswer(
            document_id=document.id,
            question=question,
            answer=qa_result.answer,
            citations=qa_result.citations,
        )
        db.add(qa_record)
        db.commit()
        db.refresh(qa_record)
        return qa_record


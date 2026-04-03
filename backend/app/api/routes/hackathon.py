"""Hackathon API routes for document analysis."""

from __future__ import annotations

import base64
import logging
from pathlib import Path
from tempfile import NamedTemporaryFile

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.auth import verify_api_key
from app.core.config import get_settings
from app.schemas.document import (
    HackathonAnalyzeRequest,
    HackathonAnalyzeResponse,
    HackathonEntityExtraction,
)
from app.services.document_processor import DocumentProcessor
from app.services.parser_service import ParserService

router = APIRouter(tags=["hackathon"])
logger = logging.getLogger(__name__)


@router.post("/hackathon/document-analyze", response_model=HackathonAnalyzeResponse, include_in_schema=False)
@router.post("/document-analyze", response_model=HackathonAnalyzeResponse)
async def analyze_document_hackathon(
    request: HackathonAnalyzeRequest,
    api_key: str = Depends(verify_api_key),
) -> HackathonAnalyzeResponse:
    """Analyze a document from base64-encoded content.
    
    Accepts Base64-encoded files (PDF, DOCX, or image) and returns
    extracted summary, entities, and sentiment.
    
    Args:
        request: Document analysis request with base64-encoded file
        api_key: API key from header (if required)
        
    Returns:
        Analysis response with summary, entities, and sentiment
        
    Raises:
        HTTPException: If file is invalid or processing fails
    """
    settings = get_settings()
    
    try:
        # Decode base64 file
        try:
            file_bytes = base64.b64decode(request.fileBase64, validate=True)
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid base64 encoding for file content.",
            ) from exc
        
        # Validate file type
        file_type = request.fileType.lower()
        extension = _get_extension_from_type(file_type)
        
        # Validate file size
        file_size_mb = len(file_bytes) / (1024 * 1024)
        if file_size_mb > settings.max_file_size_mb:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"File size exceeds {settings.max_file_size_mb}MB limit.",
            )
        
        # Create temporary file for parsing
        with NamedTemporaryFile(
            suffix=extension,
            delete=False,
            dir=settings.upload_dir,
        ) as tmp:
            tmp.write(file_bytes)
            tmp_path = tmp.name
        
        try:
            # Parse document
            parser = ParserService(settings)
            parsed = parser.extract_text(tmp_path, extension)
            
            # Analyze with AI
            processor = DocumentProcessor(settings)
            analysis = processor.ai_service.analyze_document(request.fileName, parsed.text)
            
            # Map entities to hackathon format
            entities = HackathonEntityExtraction(
                names=analysis.entities.get("names", []),
                dates=analysis.entities.get("dates", []),
                organizations=analysis.entities.get("organizations", []),
                amounts=analysis.entities.get("amounts", []),
            )
            
            return HackathonAnalyzeResponse(
                status="success",
                fileName=request.fileName,
                summary=analysis.summary,
                entities=entities,
                sentiment=analysis.sentiment,
            )
        
        finally:
            # Clean up temporary file
            try:
                Path(tmp_path).unlink(missing_ok=True)
            except Exception:
                logger.warning("Failed to delete temporary file: %s", tmp_path)
    
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Document analysis failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Document analysis failed. Please check the file format and try again.",
        ) from exc


def _get_extension_from_type(file_type: str) -> str:
    """Get file extension from file type.
    
    Args:
        file_type: File type (pdf, docx, image)
        
    Returns:
        File extension with dot prefix
        
    Raises:
        HTTPException: If file type is invalid
    """
    type_map = {
        "pdf": ".pdf",
        "docx": ".docx",
        "image": ".png",
    }
    
    extension = type_map.get(file_type.lower())
    if not extension:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid file type. Supported: pdf, docx, image",
        )
    
    return extension

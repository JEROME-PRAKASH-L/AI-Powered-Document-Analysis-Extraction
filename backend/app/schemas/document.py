from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ORMBaseModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class CitationRead(BaseModel):
    label: str
    excerpt: str


class QuestionAnswerRead(ORMBaseModel):
    id: str
    question: str
    answer: str
    citations: list[CitationRead] = Field(default_factory=list)
    created_at: datetime


class DocumentListItem(ORMBaseModel):
    id: str
    original_name: str
    extension: str
    content_type: str | None = None
    file_size: int
    page_count: int | None = None
    used_ocr: bool
    processing_status: str
    processing_error: str | None = None
    ai_provider: str | None = None
    summary: str | None = None
    sentiment: str | None = None
    keywords: list[str] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class DocumentDetail(DocumentListItem):
    extracted_text: str | None = None
    entities: dict[str, list[str]] = Field(default_factory=dict)
    qa_history: list[QuestionAnswerRead] = Field(default_factory=list)


class UploadResponse(BaseModel):
    document: DocumentDetail


class AskRequest(BaseModel):
    question: str = Field(min_length=3, max_length=500)


class AskResponse(BaseModel):
    question_answer: QuestionAnswerRead


# Hackathon API Schemas
class HackathonAnalyzeRequest(BaseModel):
    """Request schema for hackathon document analysis endpoint."""
    fileName: str = Field(min_length=1, max_length=255)
    fileType: str = Field(min_length=1, max_length=20)
    fileBase64: str = Field(min_length=1, description="Base64-encoded file content")


class HackathonEntityExtraction(BaseModel):
    """Entity extraction response for hackathon."""
    names: list[str] = Field(default_factory=list)
    dates: list[str] = Field(default_factory=list)
    organizations: list[str] = Field(default_factory=list)
    amounts: list[str] = Field(default_factory=list)


class HackathonAnalyzeResponse(BaseModel):
    """Response schema for hackathon document analysis endpoint."""
    status: str = Field(description="success or error")
    fileName: str
    summary: str
    entities: HackathonEntityExtraction
    sentiment: str = Field(pattern="^(Positive|Neutral|Negative)$")

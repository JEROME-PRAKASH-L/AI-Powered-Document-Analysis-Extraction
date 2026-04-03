from __future__ import annotations

import uuid

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, JSON, String, Text, func
from sqlalchemy.orm import relationship

from app.core.database import Base


class Document(Base):
    __tablename__ = "documents"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    original_name = Column(String(255), nullable=False)
    stored_name = Column(String(255), nullable=False, unique=True)
    content_type = Column(String(255), nullable=True)
    extension = Column(String(16), nullable=False)
    file_size = Column(Integer, nullable=False)
    checksum = Column(String(64), nullable=False)
    extracted_text = Column(Text, nullable=True)
    summary = Column(Text, nullable=True)
    entities = Column(JSON, nullable=False, default=dict)
    keywords = Column(JSON, nullable=False, default=list)
    sentiment = Column(String(32), nullable=True)
    page_count = Column(Integer, nullable=True)
    used_ocr = Column(Boolean, nullable=False, default=False)
    processing_status = Column(String(32), nullable=False, default="processing")
    processing_error = Column(Text, nullable=True)
    ai_provider = Column(String(32), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    qa_history = relationship(
        "QuestionAnswer",
        back_populates="document",
        cascade="all, delete-orphan",
        order_by=lambda: QuestionAnswer.created_at.desc(),
    )


class QuestionAnswer(Base):
    __tablename__ = "question_answers"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    document_id = Column(String, ForeignKey("documents.id", ondelete="CASCADE"), nullable=False)
    question = Column(Text, nullable=False)
    answer = Column(Text, nullable=False)
    citations = Column(JSON, nullable=False, default=list)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())

    document = relationship("Document", back_populates="qa_history")

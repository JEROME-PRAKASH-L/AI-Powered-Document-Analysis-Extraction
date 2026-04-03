from __future__ import annotations

import shutil
from dataclasses import dataclass, field
from pathlib import Path

import fitz
import pdfplumber
import pytesseract
from docx import Document as DocxDocument
from PIL import Image, ImageOps

from app.core.config import Settings
from app.services.entity_extractor import EntityExtractor


@dataclass(slots=True)
class ParsedDocument:
    text: str
    page_count: int | None
    used_ocr: bool
    metadata: dict[str, str] = field(default_factory=dict)


class ParserService:
    image_extensions = {".png", ".jpg", ".jpeg"}
    ocr_language_fallback = "eng"
    pdf_ocr_scale = 2.0
    min_page_text_chars = 30

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.entity_extractor = EntityExtractor()
        if settings.tesseract_cmd:
            pytesseract.pytesseract.tesseract_cmd = settings.tesseract_cmd

    def extract_text(self, file_path: Path, extension: str) -> ParsedDocument:
        extension = extension.lower()
        if extension == ".pdf":
            return self._extract_pdf(file_path)
        if extension == ".docx":
            return self._extract_docx(file_path)
        if extension in self.image_extensions:
            return self._extract_image(file_path)
        raise ValueError(f"Unsupported extension for parsing: {extension}")

    def _extract_pdf(self, file_path: Path) -> ParsedDocument:
        page_sections: list[str] = []
        page_count = 0
        metadata: dict[str, str] = {}
        used_ocr = False

        try:
            with pdfplumber.open(file_path) as pdf, fitz.open(file_path) as fitz_doc:
                page_count = len(pdf.pages)
                metadata = {
                    key: str(value)
                    for key, value in (pdf.metadata or {}).items()
                    if isinstance(value, (str, int, float)) and str(value).strip()
                }

                for index, page in enumerate(pdf.pages, start=1):
                    native_text = self.entity_extractor.clean_text(page.extract_text() or "")
                    final_text = native_text

                    if self._page_needs_ocr(native_text):
                        try:
                            ocr_text = self._ocr_pdf_page(fitz_doc[index - 1])
                        except ValueError:
                            if not native_text:
                                raise
                        else:
                            if len(ocr_text) > len(native_text):
                                final_text = ocr_text
                                used_ocr = True

                    if final_text:
                        page_sections.append(f"Page {index}\n{final_text}")

            combined = self.entity_extractor.clean_text("\n\n".join(page_sections))
            if not combined:
                raise ValueError("No readable text was found in this PDF.")

            return ParsedDocument(
                text=combined,
                page_count=page_count,
                used_ocr=used_ocr,
                metadata=metadata,
            )
        except Exception as exc:
            raise ValueError(f"Failed to extract text from PDF: {str(exc)}") from exc

    def _extract_docx(self, file_path: Path) -> ParsedDocument:
        try:
            document = DocxDocument(file_path)
            blocks: list[str] = []

            for paragraph in document.paragraphs:
                text = self.entity_extractor.clean_text(paragraph.text)
                if text:
                    blocks.append(text)

            for table in document.tables:
                for row in table.rows:
                    cells = [self.entity_extractor.clean_text(cell.text) for cell in row.cells]
                    cells = [cell for cell in cells if cell]
                    if cells:
                        blocks.append(" | ".join(cells))

            text = self.entity_extractor.clean_text("\n\n".join(blocks))
            if not text:
                raise ValueError("This DOCX file does not contain readable text.")

            metadata = {
                "title": document.core_properties.title or "",
                "author": document.core_properties.author or "",
            }
            metadata = {key: value for key, value in metadata.items() if value}
            return ParsedDocument(text=text, page_count=1, used_ocr=False, metadata=metadata)
        except Exception as exc:
            raise ValueError(f"Failed to extract text from DOCX: {str(exc)}") from exc

    def _extract_image(self, file_path: Path) -> ParsedDocument:
        try:
            with Image.open(file_path) as image:
                metadata = {
                    "format": str(image.format or ""),
                    "width": str(image.width),
                    "height": str(image.height),
                }
                text = self._ocr_image(image)

            if not text:
                raise ValueError("No readable text was found in this image.")

            return ParsedDocument(
                text=text,
                page_count=1,
                used_ocr=True,
                metadata={key: value for key, value in metadata.items() if value},
            )
        except Exception as exc:
            raise ValueError(f"Failed to process image: {str(exc)}") from exc

    def _ocr_pdf_page(self, page: fitz.Page) -> str:
        self._ensure_tesseract_available()
        pixmap = page.get_pixmap(matrix=fitz.Matrix(self.pdf_ocr_scale, self.pdf_ocr_scale), alpha=False)
        image = Image.frombytes("RGB", [pixmap.width, pixmap.height], pixmap.samples)
        return self._ocr_image(image)

    def _ocr_image(self, image: Image.Image) -> str:
        self._ensure_tesseract_available()
        processed = self._preprocess_image_for_ocr(image)
        text = pytesseract.image_to_string(
            processed,
            lang=self.settings.ocr_language or self.ocr_language_fallback,
            config="--psm 6",
        )
        return self.entity_extractor.clean_text(text)

    def _preprocess_image_for_ocr(self, image: Image.Image) -> Image.Image:
        grayscale = ImageOps.grayscale(image)
        resized = grayscale
        if max(grayscale.size) < 1400:
            resized = grayscale.resize((grayscale.width * 2, grayscale.height * 2))
        contrasted = ImageOps.autocontrast(resized)
        thresholded = contrasted.point(lambda pixel: 255 if pixel > 155 else 0)
        return thresholded

    def _page_needs_ocr(self, page_text: str) -> bool:
        cleaned = self.entity_extractor.clean_text(page_text)
        if len(cleaned) < self.min_page_text_chars:
            return True
        alpha_chars = sum(1 for char in cleaned if char.isalpha())
        return alpha_chars < max(20, len(cleaned) // 4)

    def _ensure_tesseract_available(self) -> None:
        if shutil.which(pytesseract.pytesseract.tesseract_cmd):
            return
        raise ValueError(
            "Tesseract OCR is not installed or not configured. Install 'tesseract-ocr' or set TESSERACT_CMD."
        )

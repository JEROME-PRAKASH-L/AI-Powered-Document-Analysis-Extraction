from __future__ import annotations

import base64
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import fitz
from docx import Document as DocxDocument
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

PROJECT_ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = PROJECT_ROOT / "backend"

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings
from app.main import app
from app.services.parser_service import ParserService


SAMPLE_TEXT = (
    "ABC Pvt Ltd issued an invoice to Ravi Kumar on 10 March 2026 for INR 10,000. "
    "The transaction was successful and approved."
)


def encode_file(path: Path) -> str:
    return base64.b64encode(path.read_bytes()).decode("utf-8")


class HackathonApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.client = TestClient(app)

    def setUp(self) -> None:
        os.environ["API_KEY_REQUIRED"] = "true"
        os.environ["API_KEY"] = "sk_track2_test_key"
        os.environ["AI_PROVIDER"] = "auto"
        os.environ["OPENAI_API_KEY"] = ""
        os.environ["GEMINI_API_KEY"] = ""
        get_settings.cache_clear()

    def test_missing_api_key_returns_401(self) -> None:
        response = self.client.post(
            "/api/document-analyze",
            json={
                "fileName": "sample.pdf",
                "fileType": "pdf",
                "fileBase64": "JVBERi0xLjQK",
            },
        )
        self.assertEqual(response.status_code, 401)

    def test_invalid_api_key_returns_401(self) -> None:
        response = self.client.post(
            "/api/document-analyze",
            headers={"x-api-key": "wrong-key"},
            json={
                "fileName": "sample.pdf",
                "fileType": "pdf",
                "fileBase64": "JVBERi0xLjQK",
            },
        )
        self.assertEqual(response.status_code, 401)

    def test_invalid_base64_returns_400(self) -> None:
        response = self.client.post(
            "/api/document-analyze",
            headers={"x-api-key": "sk_track2_test_key"},
            json={
                "fileName": "broken.pdf",
                "fileType": "pdf",
                "fileBase64": "not-valid-base64",
            },
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("Invalid base64", response.json()["detail"])

    def test_invalid_file_type_returns_400(self) -> None:
        response = self.client.post(
            "/api/document-analyze",
            headers={"x-api-key": "sk_track2_test_key"},
            json={
                "fileName": "sample.txt",
                "fileType": "txt",
                "fileBase64": base64.b64encode(b"hello").decode("utf-8"),
            },
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("Invalid file type", response.json()["detail"])

    def test_pdf_request_succeeds_and_returns_expected_contract(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            pdf_path = Path(temp_dir) / "sample.pdf"
            self._create_text_pdf(pdf_path, SAMPLE_TEXT)

            response = self.client.post(
                "/api/document-analyze",
                headers={"x-api-key": "sk_track2_test_key"},
                json={
                    "fileName": "sample.pdf",
                    "fileType": "pdf",
                    "fileBase64": encode_file(pdf_path),
                },
            )

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["status"], "success")
        self.assertEqual(payload["fileName"], "sample.pdf")
        self.assertIn("summary", payload)
        self.assertIn("entities", payload)
        self.assertIn("sentiment", payload)
        self.assertIn("Ravi Kumar", payload["entities"]["names"])
        self.assertIn("ABC Pvt Ltd", payload["entities"]["organizations"])
        self.assertIn("INR 10,000", payload["entities"]["amounts"])
        self.assertEqual(set(payload["entities"].keys()), {"names", "dates", "organizations", "amounts"})
        self.assertIn(payload["sentiment"], {"Positive", "Neutral", "Negative"})

    def test_docx_request_succeeds_and_returns_expected_contract(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            docx_path = Path(temp_dir) / "sample.docx"
            self._create_docx(docx_path, SAMPLE_TEXT)

            response = self.client.post(
                "/api/document-analyze",
                headers={"x-api-key": "sk_track2_test_key"},
                json={
                    "fileName": "sample.docx",
                    "fileType": "docx",
                    "fileBase64": encode_file(docx_path),
                },
            )

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["status"], "success")
        self.assertIn("ABC Pvt Ltd", payload["entities"]["organizations"])
        self.assertIn("INR 10,000", payload["entities"]["amounts"])
        self.assertIn(payload["sentiment"], {"Positive", "Neutral", "Negative"})

    def test_legacy_alias_matches_primary_contract(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            pdf_path = Path(temp_dir) / "sample.pdf"
            self._create_text_pdf(pdf_path, SAMPLE_TEXT)
            payload = {
                "fileName": "sample.pdf",
                "fileType": "pdf",
                "fileBase64": encode_file(pdf_path),
            }

            primary = self.client.post(
                "/api/document-analyze",
                headers={"x-api-key": "sk_track2_test_key"},
                json=payload,
            )
            legacy = self.client.post(
                "/api/hackathon/document-analyze",
                headers={"x-api-key": "sk_track2_test_key"},
                json=payload,
            )

        self.assertEqual(primary.status_code, 200)
        self.assertEqual(legacy.status_code, 200)
        self.assertEqual(set(primary.json().keys()), set(legacy.json().keys()))

    def test_image_parser_uses_ocr_text(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            image_path = Path(temp_dir) / "sample.png"
            self._create_image(image_path, "Invoice for Ravi Kumar")

            parser = ParserService(get_settings())
            with patch("app.services.parser_service.shutil.which", return_value="/usr/bin/tesseract"), patch(
                "app.services.parser_service.pytesseract.image_to_string",
                return_value="ABC Pvt Ltd invoice for Ravi Kumar on 10 March 2026 for INR 10,000",
            ):
                parsed = parser.extract_text(image_path, ".png")

        self.assertTrue(parsed.used_ocr)
        self.assertIn("ABC Pvt Ltd", parsed.text)
        self.assertIn("INR 10,000", parsed.text)

    def test_scanned_pdf_parser_falls_back_to_ocr(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            pdf_path = Path(temp_dir) / "scanned.pdf"
            self._create_scanned_pdf(pdf_path, "Scanned invoice for Ravi Kumar")

            parser = ParserService(get_settings())
            with patch("app.services.parser_service.shutil.which", return_value="/usr/bin/tesseract"), patch(
                "app.services.parser_service.pytesseract.image_to_string",
                return_value="ABC Pvt Ltd issued invoice to Ravi Kumar on 10 March 2026 for INR 10,000",
            ):
                parsed = parser.extract_text(pdf_path, ".pdf")

        self.assertTrue(parsed.used_ocr)
        self.assertIn("Page 1", parsed.text)
        self.assertIn("ABC Pvt Ltd", parsed.text)

    def _create_text_pdf(self, path: Path, text: str) -> None:
        document = fitz.open()
        page = document.new_page()
        page.insert_text((72, 72), text, fontsize=12)
        document.save(path)
        document.close()

    def _create_docx(self, path: Path, text: str) -> None:
        document = DocxDocument()
        document.add_paragraph(text)
        document.save(path)

    def _create_image(self, path: Path, text: str) -> None:
        image = Image.new("RGB", (1400, 420), color="white")
        draw = ImageDraw.Draw(image)
        draw.text((50, 120), text, fill="black")
        image.save(path)

    def _create_scanned_pdf(self, path: Path, text: str) -> None:
        image = Image.new("RGB", (1400, 420), color="white")
        draw = ImageDraw.Draw(image)
        draw.text((50, 120), text, fill="black")
        image.save(path, "PDF", resolution=200.0)


if __name__ == "__main__":
    unittest.main()

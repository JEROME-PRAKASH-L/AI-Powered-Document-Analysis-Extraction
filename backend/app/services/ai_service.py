from __future__ import annotations

import json
import logging
import re
from dataclasses import dataclass

from google import genai
from google.genai import types
from openai import OpenAI

from app.core.config import Settings
from app.services.entity_extractor import EntityExtractor, dedupe_preserve_order

logger = logging.getLogger(__name__)


@dataclass(slots=True)
class AIAnalysisResult:
    summary: str
    entities: dict[str, list[str]]
    keywords: list[str]
    sentiment: str
    provider: str | None


@dataclass(slots=True)
class QuestionAnswerResult:
    answer: str
    citations: list[dict[str, str]]
    provider: str | None


class AIService:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.entity_extractor = EntityExtractor()
        self._openai_client = OpenAI(api_key=settings.openai_api_key) if settings.openai_api_key else None
        self._gemini_client = genai.Client(api_key=settings.gemini_api_key) if settings.gemini_api_key else None

    def analyze_document(self, filename: str, text: str) -> AIAnalysisResult:
        local_entities = self._normalized_entities(self.entity_extractor.extract(text))
        local_keywords = self.entity_extractor.extract_keywords(text)
        local_summary = self.entity_extractor.summarize_locally(text)
        local_sentiment = self.entity_extractor.classify_sentiment(text)
        provider = self._resolve_provider()
        if not provider:
            return AIAnalysisResult(
                summary=local_summary,
                entities=local_entities,
                keywords=local_keywords,
                sentiment=local_sentiment,
                provider=None,
            )

        prompt = (
            "You are an expert document intelligence assistant for hackathon evaluation.\n"
            "Analyze the provided document and return valid JSON only.\n"
            "Prioritize accurate extraction of the main people, dates, organizations, and monetary amounts.\n"
            "The summary must be concise, factual, and directly grounded in the text.\n"
            "Schema:\n"
            "{\n"
            '  "summary": "1-3 sentence concise summary",\n'
            '  "entities": {\n'
            '    "names": ["..."],\n'
            '    "dates": ["..."],\n'
            '    "organizations": ["..."],\n'
            '    "amounts": ["..."],\n'
            '    "emails": ["..."],\n'
            '    "phones": ["..."]\n'
            "  },\n"
            '  "sentiment": "Positive/Neutral/Negative"\n'
            "}\n"
            "Do not include markdown fences or extra commentary.\n\n"
            f"Filename: {filename}\n"
            "Document excerpt:\n"
            f"{self._build_analysis_excerpt(text)}"
        )

        try:
            raw = self._generate_text(provider, prompt)
            parsed = self._extract_json(raw)
            ai_summary = str(parsed.get("summary", "")).strip() or local_summary
            ai_entities_raw = parsed.get("entities", {})
            ai_entities = ai_entities_raw if isinstance(ai_entities_raw, dict) else {}
            ai_sentiment = self._validate_sentiment(str(parsed.get("sentiment", local_sentiment)).strip()) or local_sentiment
            merged_entities = self._merge_entities(local_entities, self._normalized_entities(ai_entities))
            return AIAnalysisResult(
                summary=ai_summary,
                entities=merged_entities,
                keywords=local_keywords,
                sentiment=ai_sentiment,
                provider=provider,
            )
        except Exception as exc:
            logger.warning("AI analysis failed, falling back to local heuristics: %s", exc)
            return AIAnalysisResult(
                summary=local_summary,
                entities=local_entities,
                keywords=local_keywords,
                sentiment=local_sentiment,
                provider=None,
            )

    def answer_question(self, filename: str, text: str, question: str) -> QuestionAnswerResult:
        chunks = self.entity_extractor.chunk_text(
            text,
            chunk_size=self.settings.chunk_size,
            overlap=self.settings.chunk_overlap,
        )
        ranked_chunks = self.entity_extractor.rank_chunks(question, chunks)
        selected_chunks = ranked_chunks[: self.settings.question_context_chunks]
        provider = self._resolve_provider()
        if not provider:
            return self._local_answer(question, selected_chunks)

        context = "\n\n".join(
            f"[{chunk['label']}]\n{str(chunk['text'])}" for chunk in selected_chunks
        )
        prompt = (
            "Answer the user's question using only the supplied document excerpts.\n"
            "If the answer is not present, say that it is not clearly stated in the document.\n"
            "Return valid JSON only with this schema:\n"
            "{\n"
            '  "answer": "clear answer",\n'
            '  "citations": [{"label": "Chunk 1", "excerpt": "short supporting excerpt"}]\n'
            "}\n\n"
            f"Filename: {filename}\n"
            f"Question: {question}\n\n"
            f"Document excerpts:\n{context}"
        )

        try:
            raw = self._generate_text(provider, prompt)
            parsed = self._extract_json(raw)
            answer = str(parsed.get("answer", "")).strip()
            citations_raw = parsed.get("citations", [])
            citations: list[dict[str, str]] = []
            if isinstance(citations_raw, list):
                for item in citations_raw[:3]:
                    if not isinstance(item, dict):
                        continue
                    label = str(item.get("label", "")).strip()
                    excerpt = str(item.get("excerpt", "")).strip()
                    if label and excerpt:
                        citations.append({"label": label, "excerpt": excerpt[:320]})
            if not answer:
                raise ValueError("Model returned an empty answer.")
            if not citations and selected_chunks:
                first = selected_chunks[0]
                citations.append(
                    {
                        "label": str(first["label"]),
                        "excerpt": str(first["text"])[:320],
                    }
                )
            return QuestionAnswerResult(answer=answer, citations=citations, provider=provider)
        except Exception as exc:
            logger.warning("AI Q&A failed, using local fallback: %s", exc)
            return self._local_answer(question, selected_chunks)

    def _validate_sentiment(self, sentiment: str) -> str | None:
        """Validate sentiment value and return normalized form.
        
        Args:
            sentiment: Sentiment string to validate
            
        Returns:
            Normalized sentiment or None if invalid
        """
        normalized = sentiment.strip().capitalize()
        if normalized in ("Positive", "Neutral", "Negative"):
            return normalized
        return None

    def _local_answer(self, question: str, chunks: list[dict[str, str | int]]) -> QuestionAnswerResult:
        if not chunks:
            return QuestionAnswerResult(
                answer="No extracted text is available for this document yet.",
                citations=[],
                provider=None,
            )

        best_chunk = chunks[0]
        text = str(best_chunk["text"])
        sentences = re.split(r"(?<=[.!?])\s+", text)
        question_tokens = {token.lower() for token in re.findall(r"[A-Za-z]{3,}", question)}
        scored = []
        for sentence in sentences:
            lowered = sentence.lower()
            score = sum(lowered.count(token) for token in question_tokens)
            scored.append((score, sentence.strip()))

        best_sentences = [sentence for score, sentence in sorted(scored, reverse=True) if score > 0][:2]
        excerpt = " ".join(best_sentences) if best_sentences else text[:320]
        answer = (
            excerpt
            if best_sentences
            else "I could not find a direct answer with local retrieval alone. Review the cited excerpt for context."
        )
        return QuestionAnswerResult(
            answer=answer,
            citations=[{"label": str(best_chunk["label"]), "excerpt": text[:320]}],
            provider=None,
        )

    def _resolve_provider(self) -> str | None:
        provider = self.settings.ai_provider.lower().strip()
        if provider == "openai" and self._openai_client:
            return "openai"
        if provider == "gemini" and self._gemini_client:
            return "gemini"
        if provider == "auto":
            if self._openai_client:
                return "openai"
            if self._gemini_client:
                return "gemini"
        return None

    def _generate_text(self, provider: str, prompt: str) -> str:
        if provider == "openai":
            if not self._openai_client:
                raise ValueError("OpenAI client is not configured.")
            response = self._openai_client.responses.create(
                model=self.settings.openai_model,
                input=prompt,
            )
            return response.output_text

        if provider == "gemini":
            if not self._gemini_client:
                raise ValueError("Gemini client is not configured.")
            response = self._gemini_client.models.generate_content(
                model=self.settings.gemini_model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    temperature=0.2,
                    response_mime_type="application/json",
                ),
            )
            return response.text or ""

        raise ValueError(f"Unsupported provider: {provider}")

    def _build_analysis_excerpt(self, text: str) -> str:
        cleaned = self.entity_extractor.clean_text(text)
        if len(cleaned) <= self.settings.analysis_excerpt_chars:
            return cleaned

        third = self.settings.analysis_excerpt_chars // 3
        middle_start = max((len(cleaned) // 2) - (third // 2), 0)
        return (
            "[Beginning]\n"
            f"{cleaned[:third]}\n\n"
            "[Middle]\n"
            f"{cleaned[middle_start:middle_start + third]}\n\n"
            "[End]\n"
            f"{cleaned[-third:]}"
        )

    def _extract_json(self, payload: str) -> dict:
        try:
            return json.loads(payload)
        except json.JSONDecodeError:
            match = re.search(r"\{.*\}", payload, re.DOTALL)
            if not match:
                raise
            return json.loads(match.group(0))

    def _normalized_entities(self, entities: dict[str, object]) -> dict[str, list[str]]:
        normalized = {
            "names": [],
            "dates": [],
            "organizations": [],
            "amounts": [],
            "emails": [],
            "phones": [],
        }
        for key in normalized:
            value = entities.get(key, [])
            if isinstance(value, list):
                normalized[key] = dedupe_preserve_order([str(item) for item in value])[:12]
        return normalized

    def _merge_entities(
        self,
        first: dict[str, list[str]],
        second: dict[str, list[str]],
    ) -> dict[str, list[str]]:
        merged: dict[str, list[str]] = {}
        for key in {"names", "dates", "organizations", "amounts", "emails", "phones"}:
            merged[key] = dedupe_preserve_order(first.get(key, []) + second.get(key, []))[:12]
        return merged

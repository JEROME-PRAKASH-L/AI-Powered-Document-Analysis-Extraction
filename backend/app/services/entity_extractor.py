from __future__ import annotations

import re
from collections import Counter

EMAIL_PATTERN = re.compile(r"\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[A-Za-z]{2,}\b")
PHONE_PATTERN = re.compile(r"(?:(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3}[\s.-]?\d{3,4}[\s.-]?\d{3,4})")
DATE_PATTERN = re.compile(
    r"\b(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|"
    r"(?:\d{1,2}\s+)?(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4}|"
    r"\d{4}-\d{2}-\d{2}|"
    r"\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4})\b",
    re.IGNORECASE,
)
NAME_PATTERN = re.compile(r"\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3}\b")
ORGANIZATION_PATTERN = re.compile(
    r"\b(?:[A-Z][A-Za-z&.,'-]*\s+){0,4}"
    r"(?:Ltd|Limited|LLP|LLC|Inc|Incorporated|Corporation|Corp|Company|Co|Bank|University|Institute|"
    r"Technologies|Technology|Solutions|Systems|Services|Foundation|Hospital|Agency|Ministry|Department|"
    r"Pvt\.?\s+Ltd\.?)\b",
)
AMOUNT_PATTERN = re.compile(
    r"\b(?:₹|Rs\.?|INR|USD|EUR|\$|£)\s?\d[\d,]*(?:\.\d{1,2})?\b|"
    r"\b\d[\d,]*(?:\.\d{1,2})?\s?(?:rupees|dollars|usd|eur|inr)\b",
    re.IGNORECASE,
)
WORD_PATTERN = re.compile(r"[A-Za-z][A-Za-z'-]{2,}")
SENTENCE_SPLIT_PATTERN = re.compile(r"(?<=[.!?])\s+")

STOPWORDS = {
    "about",
    "above",
    "after",
    "again",
    "against",
    "analysis",
    "and",
    "been",
    "being",
    "below",
    "between",
    "both",
    "could",
    "document",
    "from",
    "have",
    "into",
    "more",
    "other",
    "their",
    "there",
    "these",
    "this",
    "through",
    "under",
    "very",
    "were",
    "what",
    "when",
    "where",
    "which",
    "while",
    "with",
    "your",
}

NAME_BLOCKLIST = {
    "Page",
    "Table",
    "Summary",
    "Document",
    "Analysis",
    "Company",
    "Address",
    "Phone",
    "Email",
    "Date",
    "Invoice",
}

ORGANIZATION_BLOCKLIST = {
    "Summary",
    "Document",
    "Analysis",
    "Page",
}

POSITIVE_HINTS = {
    "approved",
    "award",
    "benefit",
    "excellent",
    "gain",
    "good",
    "growth",
    "improved",
    "increase",
    "profit",
    "recommended",
    "resolved",
    "success",
    "successful",
}

NEGATIVE_HINTS = {
    "breach",
    "complaint",
    "concern",
    "decline",
    "default",
    "delay",
    "error",
    "failure",
    "issue",
    "loss",
    "negative",
    "overdue",
    "penalty",
    "problem",
    "risk",
    "termination",
}


def dedupe_preserve_order(values: list[str]) -> list[str]:
    seen: set[str] = set()
    output: list[str] = []
    for value in values:
        clean = re.sub(r"\s+", " ", value).strip(" ,.;:-")
        if not clean:
            continue
        key = clean.casefold()
        if key in seen:
            continue
        seen.add(key)
        output.append(clean)
    return output


class EntityExtractor:
    def clean_text(self, text: str) -> str:
        text = text.replace("\x00", " ")
        text = re.sub(r"\r\n?", "\n", text)
        text = re.sub(r"[ \t]+", " ", text)
        text = re.sub(r"\n{3,}", "\n\n", text)
        return text.strip()

    def extract(self, text: str) -> dict[str, list[str]]:
        cleaned = self.clean_text(text)
        names = [
            match.group(0)
            for match in NAME_PATTERN.finditer(cleaned)
            if not any(token in NAME_BLOCKLIST for token in match.group(0).split())
        ]
        organizations = [
            match.group(0)
            for match in ORGANIZATION_PATTERN.finditer(cleaned)
            if match.group(0).split()[0] not in ORGANIZATION_BLOCKLIST
        ]
        return {
            "names": dedupe_preserve_order(names)[:12],
            "dates": dedupe_preserve_order(DATE_PATTERN.findall(cleaned))[:12],
            "organizations": dedupe_preserve_order(organizations)[:12],
            "amounts": dedupe_preserve_order(AMOUNT_PATTERN.findall(cleaned))[:12],
            "emails": dedupe_preserve_order(EMAIL_PATTERN.findall(cleaned))[:12],
            "phones": dedupe_preserve_order(PHONE_PATTERN.findall(cleaned))[:12],
        }

    def extract_keywords(self, text: str, limit: int = 12) -> list[str]:
        words = [
            word.lower()
            for word in WORD_PATTERN.findall(text)
            if len(word) > 3 and word.lower() not in STOPWORDS
        ]
        counts = Counter(words)
        ranked = sorted(counts.items(), key=lambda item: (-item[1], item[0]))
        return [word for word, _count in ranked[:limit]]

    def summarize_locally(self, text: str, max_sentences: int = 3) -> str:
        cleaned = self.clean_text(text)
        sentences = [
            sentence.strip()
            for sentence in SENTENCE_SPLIT_PATTERN.split(cleaned)
            if len(sentence.split()) >= 5
        ]
        if not sentences:
            return cleaned[:500] + ("..." if len(cleaned) > 500 else "")

        keywords = self.extract_keywords(cleaned, limit=15)
        ranked: list[tuple[int, int, str]] = []
        for index, sentence in enumerate(sentences):
            lowered = sentence.lower()
            keyword_score = sum(lowered.count(keyword) for keyword in keywords)
            numeric_bonus = 2 if re.search(r"\d", sentence) else 0
            ranked.append((keyword_score + numeric_bonus, -index, sentence))

        top_sentences = [
            sentence
            for _score, _index, sentence in sorted(ranked, reverse=True)[:max_sentences]
        ]
        ordered_summary = [
            sentence
            for sentence in sentences
            if sentence in top_sentences
        ]
        summary = " ".join(ordered_summary[:max_sentences])
        return summary[:650] + ("..." if len(summary) > 650 else "")

    def classify_sentiment(self, text: str) -> str:
        words = [word.lower() for word in re.findall(r"\b\w+\b", text)]
        positive_count = sum(1 for word in words if word in POSITIVE_HINTS)
        negative_count = sum(1 for word in words if word in NEGATIVE_HINTS)

        if positive_count >= negative_count + 2:
            return "Positive"
        if negative_count >= positive_count + 2:
            return "Negative"
        return "Neutral"

    def chunk_text(self, text: str, chunk_size: int, overlap: int) -> list[dict[str, str | int]]:
        cleaned = self.clean_text(text)
        if not cleaned:
            return []

        chunks: list[dict[str, str | int]] = []
        start = 0
        index = 1
        while start < len(cleaned):
            end = min(len(cleaned), start + chunk_size)
            chunk = cleaned[start:end]
            chunks.append(
                {
                    "id": index,
                    "label": f"Chunk {index}",
                    "text": chunk,
                }
            )
            if end >= len(cleaned):
                break
            start = max(0, end - overlap)
            index += 1
        return chunks

    def rank_chunks(self, question: str, chunks: list[dict[str, str | int]]) -> list[dict[str, str | int]]:
        question_tokens = {
            token.lower()
            for token in WORD_PATTERN.findall(question)
            if len(token) > 2 and token.lower() not in STOPWORDS
        }
        if not question_tokens:
            return chunks

        scored: list[tuple[int, dict[str, str | int]]] = []
        for chunk in chunks:
            chunk_text = str(chunk["text"]).lower()
            chunk_tokens = set(WORD_PATTERN.findall(chunk_text))
            overlap_score = len(question_tokens & {token.lower() for token in chunk_tokens})
            frequency_score = sum(chunk_text.count(token) for token in question_tokens)
            total_score = (overlap_score * 5) + frequency_score
            scored.append((total_score, chunk))

        ranked = sorted(scored, key=lambda item: item[0], reverse=True)
        best = [chunk for score, chunk in ranked if score > 0]
        return best if best else chunks[:1]

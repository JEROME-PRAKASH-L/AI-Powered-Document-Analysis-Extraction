export interface Citation {
  label: string;
  excerpt: string;
}

export interface QuestionAnswer {
  id: string;
  question: string;
  answer: string;
  citations: Citation[];
  created_at: string;
}

export interface DocumentListItem {
  id: string;
  original_name: string;
  extension: string;
  content_type?: string | null;
  file_size: number;
  page_count?: number | null;
  used_ocr: boolean;
  processing_status: string;
  processing_error?: string | null;
  ai_provider?: string | null;
  summary?: string | null;
  sentiment?: string | null;
  keywords: string[];
  created_at: string;
  updated_at: string;
}

export interface DocumentDetail extends DocumentListItem {
  extracted_text?: string | null;
  entities: Record<string, string[]>;
  qa_history: QuestionAnswer[];
}

export interface UploadResponse {
  document: DocumentDetail;
}

export interface AskResponse {
  question_answer: QuestionAnswer;
}


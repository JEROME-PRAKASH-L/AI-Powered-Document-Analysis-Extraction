"use client";

import type { LucideIcon } from "lucide-react";
import {
  Bell,
  CheckCircle2,
  Clock3,
  FileText,
  Github,
  Globe,
  KeyRound,
  Link2,
  LoaderCircle,
  MessageSquareText,
  Rocket,
  ShieldCheck,
  TerminalSquare,
  UploadCloud,
  UserCircle2,
} from "lucide-react";
import { useEffect, useState, useTransition } from "react";

import { askQuestion, fetchDocument, fetchDocuments, uploadDocument } from "@/lib/api";
import type { DocumentDetail as DocumentDetailType, DocumentListItem } from "@/lib/types";
import { formatDate } from "@/lib/utils";

const PUBLIC_SITE_URL = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
const PUBLIC_API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
const PUBLIC_GITHUB_URL = process.env.NEXT_PUBLIC_GITHUB_URL?.replace(/\/$/, "");
const SUBMISSION_DEADLINE = process.env.NEXT_PUBLIC_SUBMISSION_DEADLINE?.trim();
const REQUIRED_FIELDS = 4;
const DEFAULT_API_ENDPOINT = `${PUBLIC_API_BASE_URL}/api/document-analyze`;
const SUBMISSION_BANNER = SUBMISSION_DEADLINE
  ? `Submission details remain available until ${SUBMISSION_DEADLINE}. The deployed URL, API endpoint, GitHub repository, and API key must all be ready for evaluator review.`
  : "The deployed URL, API endpoint, GitHub repository, and API key must all be ready for evaluator review.";

const briefCards = [
  {
    title: "Problem Statement",
    description:
      "Create an intelligent document processing system that extracts, analyzes, and summarizes PDFs, DOCX files, and image documents with OCR-backed text understanding.",
    items: [
      "Process one document at a time.",
      "Accept Base64 payloads over REST.",
      "Return structured JSON with summary, entities, and sentiment.",
    ],
  },
  {
    title: "Key Features",
    description: "The product brief expects both extraction quality and strong input flexibility.",
    items: [
      "Multi-format support for PDF, DOCX, and image files.",
      "Automatic text extraction with layout-aware OCR fallback.",
      "AI-powered summarization, entity extraction, and sentiment analysis.",
    ],
  },
  {
    title: "Technical Requirements",
    description: "The implementation should remain practical and reviewable.",
    items: [
      "OCR via Tesseract or Google Cloud Vision.",
      "Flexible AI/ML model choice for summarization and extraction.",
      "Backend can use any language, with Celery allowed for async processing.",
    ],
  },
  {
    title: "Submission Requirements",
    description: "The final deliverable must be review-ready for evaluators.",
    items: [
      "Live deployed URL that is publicly accessible.",
      "Working API endpoint for document analysis.",
      "GitHub repository link with setup documentation.",
    ],
  },
];

const requestFields = [
  { field: "fileName", description: "Uploaded file name." },
  { field: "fileType", description: "Supported values: pdf, docx, or image." },
  { field: "fileBase64", description: "Base64-encoded file contents." },
];

const responseFields = [
  { field: "status", description: "Returns success or error." },
  { field: "fileName", description: "Echoes the uploaded file name." },
  { field: "summary", description: "AI-generated summary of the document content." },
  { field: "entities", description: "Structured key information such as names, dates, organizations, and amounts." },
  { field: "sentiment", description: "Positive, Neutral, or Negative." },
];

const repoFiles = [
  "README.md",
  "src/main.py",
  "requirements.txt",
  ".env.example",
];

const readmeChecklist = [
  "Description of the approach and extraction strategy.",
  "Tech stack and AI model choices.",
  "Setup instructions from clone to run.",
  "Approach notes for summary, entity extraction, and sentiment analysis.",
];

const reviewGuidelines = {
  acceptable: [
    "Using LLMs or AI models for extraction and analysis.",
    "Using third-party APIs for OCR or enhanced detection.",
  ],
  unacceptable: [
    "Hardcoded responses for known test cases.",
    "Pre-mapped answers based on expected hackathon inputs.",
  ],
};

const curlExample = `curl -X POST ${DEFAULT_API_ENDPOINT} \
  -H "Content-Type: application/json" \\
  -H "x-api-key: sk_track2_987654321" \\
  -d '{
    "fileName": "sample1.pdf",
    "fileType": "pdf",
    "fileBase64": "JVBERi0xLjQKJcfsj6IKNSAwIG9iago8PC9UeXBlIC9QYWdl..."
  }'`;

const responseExample = `{
  "status": "success",
  "fileName": "sample1.pdf",
  "summary": "This document is an invoice issued by ABC Pvt Ltd to Ravi Kumar on 10 March 2026 for an amount of INR 10,000.",
  "entities": {
    "names": ["Ravi Kumar"],
    "dates": ["10 March 2026"],
    "organizations": ["ABC Pvt Ltd"],
    "amounts": ["INR 10,000"]
  },
  "sentiment": "Neutral"
}`;

interface SubmissionFormState {
  deployedUrl: string;
  apiEndpoint: string;
  githubUrl: string;
  apiKey: string;
  notes: string;
}

const initialFormState: SubmissionFormState = {
  deployedUrl: PUBLIC_SITE_URL ?? "",
  apiEndpoint: DEFAULT_API_ENDPOINT,
  githubUrl: PUBLIC_GITHUB_URL ?? "",
  apiKey: "",
  notes: "",
};

export function DashboardShell() {
  const [documents, setDocuments] = useState<DocumentListItem[]>([]);
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(null);
  const [selectedDocument, setSelectedDocument] = useState<DocumentDetailType | null>(null);
  const [question, setQuestion] = useState("");
  const [formState, setFormState] = useState<SubmissionFormState>(initialFormState);
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [hasLoadedDraft, setHasLoadedDraft] = useState(false);
  const [isPending, startTransition] = useTransition();

  const refreshDocuments = async (preferredDocumentId?: string) => {
    try {
      const items = await fetchDocuments();
      setDocuments(items);

      const nextId = preferredDocumentId ?? selectedDocumentId ?? items[0]?.id ?? null;
      if (!nextId) {
        setSelectedDocumentId(null);
        setSelectedDocument(null);
        return;
      }

      const detail = await fetchDocument(nextId);
      setSelectedDocumentId(nextId);
      setSelectedDocument(detail);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load submission details.");
    }
  };

  useEffect(() => {
    startTransition(() => {
      void refreshDocuments();
    });
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const savedForm = window.localStorage.getItem("hackathon-submission-form");
    const savedStatus = window.localStorage.getItem("hackathon-submission-status");

    if (savedForm) {
      try {
        const parsed = JSON.parse(savedForm) as Partial<SubmissionFormState>;
        setFormState((current) => ({
          ...current,
          deployedUrl: typeof parsed.deployedUrl === "string" ? parsed.deployedUrl : current.deployedUrl,
          apiEndpoint: typeof parsed.apiEndpoint === "string" ? parsed.apiEndpoint : current.apiEndpoint,
          githubUrl: typeof parsed.githubUrl === "string" ? parsed.githubUrl : current.githubUrl,
          apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : current.apiKey,
          notes: typeof parsed.notes === "string" ? parsed.notes : current.notes,
        }));
      } catch {
        window.localStorage.removeItem("hackathon-submission-form");
      }
    }

    setIsSubmitted(savedStatus === "submitted");
    setHasLoadedDraft(true);
  }, []);

  useEffect(() => {
    if (!hasLoadedDraft || typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem("hackathon-submission-form", JSON.stringify(formState));
    window.localStorage.setItem("hackathon-submission-status", isSubmitted ? "submitted" : "draft");
  }, [formState, hasLoadedDraft, isSubmitted]);

  const handleFieldChange = (field: keyof SubmissionFormState, value: string) => {
    setFormState((current) => ({
      ...current,
      [field]: value,
    }));

    if (error) {
      setError(null);
    }

    if (isSubmitted) {
      setIsSubmitted(false);
    }
  };

  const handleUpload = async (file: File) => {
    try {
      setIsUploading(true);
      setError(null);
      const response = await uploadDocument(file);
      setSelectedDocument(response.document);
      setSelectedDocumentId(response.document.id);
      setQuestion("");
      startTransition(() => {
        void refreshDocuments(response.document.id);
      });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Upload failed.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleAsk = async () => {
    if (!selectedDocumentId || question.trim().length < 3) {
      return;
    }

    try {
      setIsAsking(true);
      setError(null);
      const response = await askQuestion(selectedDocumentId, question.trim());
      setSelectedDocument((current) =>
        current
          ? {
              ...current,
              qa_history: [response.question_answer, ...current.qa_history],
            }
          : current,
      );
      setQuestion("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Question answering failed.");
    } finally {
      setIsAsking(false);
    }
  };

  const handleResetDraft = () => {
    setFormState(initialFormState);
    setQuestion("");
    setIsSubmitted(false);
    setError(null);
  };

  const handleMarkReady = () => {
    const requiredEntries = [
      formState.deployedUrl.trim(),
      formState.apiEndpoint.trim(),
      formState.githubUrl.trim(),
      formState.apiKey.trim(),
    ];

    if (requiredEntries.some((item) => !item)) {
      setError("Complete the live URL, API endpoint, GitHub repository, and x-api-key fields before marking the submission ready.");
      return;
    }

    setError(null);
    setIsSubmitted(true);
  };

  const completedRequiredFields = [
    formState.deployedUrl.trim(),
    formState.apiEndpoint.trim(),
    formState.githubUrl.trim(),
    formState.apiKey.trim(),
  ].filter(Boolean).length;

  const entityGroups = Object.entries(selectedDocument?.entities ?? {}).filter(([, values]) => values.length > 0);
  const latestAnswer = selectedDocument?.qa_history[0] ?? null;
  const endpointPreview = formState.apiEndpoint.trim() || DEFAULT_API_ENDPOINT;
  const sampleRequest = {
    fileName: "sample1.pdf",
    fileType: "pdf",
    fileBase64: "JVBERi0xLjQKJcfsj6IKNSAwIG9iago8PC9UeXBlIC9QYWdl...",
  };

  return (
    <div className="mx-auto min-h-screen max-w-[1640px] rounded-none border border-slate-200/70 bg-white/70 shadow-[0_36px_90px_rgba(15,23,42,0.08)] backdrop-blur md:rounded-[30px]">
      <header className="flex flex-col gap-5 border-b border-slate-200 bg-white px-5 py-4 sm:px-8 lg:flex-row lg:items-center lg:justify-between">
        <BrandMark />

        <div className="flex items-center gap-4 self-end rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-600 sm:self-auto">
          <div className="text-right">
            <p className="font-semibold text-slate-800">Track 2 Submission Portal</p>
            <p className="text-xs text-slate-500">AI-Powered Document Analysis & Extraction</p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#2563eb] bg-[radial-gradient(circle_at_top,#b288ff,#5b21b6_55%,#0f172a_100%)] text-white">
            <UserCircle2 className="h-6 w-6" />
          </div>
        </div>
      </header>

      <main className="space-y-6 p-4 sm:p-6 lg:p-8">
        <section className="space-y-6">
          <div className="overflow-hidden rounded-[30px] bg-[linear-gradient(135deg,#1f59b7_0%,#194ca2_42%,#163f89_100%)] px-6 py-8 text-white shadow-[0_20px_45px_rgba(29,78,216,0.28)] sm:px-8">
            <div className="grid gap-6 xl:grid-cols-[1.25fr,0.75fr] xl:items-center">
              <div>
                <p className="inline-flex rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.28em] text-blue-100">
                  Hackathon Brief Implementation
                </p>
                <h1 className="mt-5 text-4xl font-semibold tracking-[-0.05em] sm:text-5xl">
                  AI-Powered Document Analysis & Extraction
                </h1>
                <p className="mt-4 max-w-3xl text-lg leading-8 text-blue-100">
                  An intelligent document processing system for PDFs, DOCX files, and image documents with OCR, AI summarization,
                  entity extraction, sentiment analysis, and a Base64 REST API that matches the submission brief.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <StatCard icon={FileText} label="INPUTS" value="PDF DOCX IMG" />
                <StatCard icon={ShieldCheck} label="AUTH" value="x-api-key" />
                <StatCard icon={TerminalSquare} label="ENDPOINT" value="/api/document-analyze" />
                <StatCard icon={Bell} label="SUBMISSION" value={`${completedRequiredFields}/${REQUIRED_FIELDS}`} />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4 rounded-[28px] border border-[#9cc2ff] bg-[#d9e9ff] px-5 py-5 text-[#0f4aa8] shadow-[0_18px_40px_rgba(15,74,168,0.10)] sm:flex-row sm:items-center sm:px-8">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/55">
              <Bell className="h-8 w-8" />
            </div>
            <p className="text-lg leading-8">{SUBMISSION_BANNER}</p>
          </div>
        </section>

        {error ? (
          <div className="rounded-[24px] border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        <section className="grid gap-6 xl:grid-cols-4">
          {briefCards.map((card) => (
            <BriefCard key={card.title} title={card.title} description={card.description} items={card.items} />
          ))}
        </section>

        <section className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_390px]">
          <section className="overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
            <div className="border-b border-slate-200 bg-slate-50/80 px-6 py-6 sm:px-8">
              <h2 className="text-[2rem] font-semibold tracking-[-0.04em] text-slate-900">Submission Workspace</h2>
              <p className="mt-2 text-sm text-slate-500">
                Capture the public deployment details and keep one live demo document ready for review.
              </p>
            </div>

            <div className="space-y-7 px-6 py-7 sm:px-8">
              <div className="grid gap-6 lg:grid-cols-2">
                <FormField
                  icon={Globe}
                  label="Live Deployed URL"
                  placeholder={PUBLIC_SITE_URL || "Enter the deployed frontend URL"}
                  required
                  value={formState.deployedUrl}
                  onChange={(value) => handleFieldChange("deployedUrl", value)}
                />

                <FormField
                  icon={TerminalSquare}
                  label="API Endpoint"
                  placeholder={DEFAULT_API_ENDPOINT}
                  required
                  value={formState.apiEndpoint}
                  onChange={(value) => handleFieldChange("apiEndpoint", value)}
                />
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <FormField
                  icon={Github}
                  label="GitHub Repository"
                  placeholder={PUBLIC_GITHUB_URL || "Enter the GitHub repository URL"}
                  required
                  value={formState.githubUrl}
                  onChange={(value) => handleFieldChange("githubUrl", value)}
                />

                <FormField
                  icon={KeyRound}
                  label="x-api-key"
                  placeholder="sk_track2_your_secret_key"
                  required
                  value={formState.apiKey}
                  onChange={(value) => handleFieldChange("apiKey", value)}
                />
              </div>

              <FormField
                icon={FileText}
                label="Evaluator Notes"
                placeholder="Share test notes, deployment context, sample credentials, or anything the reviewer should know."
                value={formState.notes}
                multiline
                onChange={(value) => handleFieldChange("notes", value)}
              />

              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef4ff] text-[#1d4ed8]">
                    <UploadCloud className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xl font-semibold tracking-[-0.02em] text-slate-900">Demo Document Review</p>
                    <p className="text-sm text-slate-500">
                      Upload one document so the portal can demonstrate summary, extraction, and grounded Q&A with the live backend.
                    </p>
                  </div>
                </div>

                <label className="flex cursor-pointer flex-col items-center justify-center rounded-[24px] border border-dashed border-[#90b6ff] bg-[linear-gradient(180deg,#f6f9ff_0%,#edf4ff_100%)] px-6 py-10 text-center transition hover:border-[#4f8cff] hover:bg-[linear-gradient(180deg,#eef5ff_0%,#e5f0ff_100%)]">
                  <input
                    className="hidden"
                    type="file"
                    accept=".pdf,.docx,.png,.jpg,.jpeg"
                    onChange={async (event) => {
                      const input = event.currentTarget;
                      const file = input.files?.[0];

                      if (file) {
                        await handleUpload(file);
                      }

                      input.value = "";
                    }}
                    disabled={isUploading}
                  />

                  <div className="flex items-center gap-2 rounded-full bg-[#1d4ed8] px-5 py-3 text-sm font-semibold text-white shadow-[0_12px_30px_rgba(29,78,216,0.24)]">
                    {isUploading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
                    {isUploading ? "Uploading..." : "Choose document"}
                  </div>
                  <p className="mt-4 max-w-xl text-sm leading-6 text-slate-600">
                    The upload path remains useful for live product review even though the public API accepts Base64-encoded files.
                  </p>
                </label>

                <div className="rounded-[22px] border border-slate-200 bg-slate-50 px-4 py-4">
                  {selectedDocument ? (
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{selectedDocument.original_name}</p>
                        <p className="mt-1 text-sm text-slate-500">
                          Uploaded {formatDate(selectedDocument.created_at)}
                          {selectedDocument.page_count ? ` • ${selectedDocument.page_count} pages` : ""}
                        </p>
                      </div>
                      <StatusBadge status={selectedDocument.processing_status} />
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">No demo document uploaded yet.</p>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{isSubmitted ? "Submission package ready" : "Submission draft in progress"}</p>
                  <p className="text-sm text-slate-500">
                    {isSubmitted
                      ? "The required submission fields are complete and ready to share with evaluators."
                      : "Complete the required submission fields, then mark the package ready."}
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleResetDraft}
                    className="rounded-full border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    Reset draft
                  </button>
                  <button
                    type="button"
                    onClick={handleMarkReady}
                    className="rounded-full bg-[linear-gradient(135deg,#1d4ed8_0%,#2563eb_58%,#4f8cff_100%)] px-5 py-3 text-sm font-semibold text-white shadow-[0_14px_30px_rgba(29,78,216,0.26)] transition hover:translate-y-[-1px]"
                  >
                    Mark package ready
                  </button>
                </div>
              </div>
            </div>
          </section>

          <div className="space-y-6">
            <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef4ff] text-[#1d4ed8]">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-lg font-semibold text-slate-900">Submission Checklist</p>
                  <p className="text-sm text-slate-500">These are the fields reviewers need first.</p>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                <ChecklistRow label="Live deployed URL added" checked={Boolean(formState.deployedUrl.trim())} />
                <ChecklistRow label="API endpoint added" checked={Boolean(formState.apiEndpoint.trim())} />
                <ChecklistRow label="GitHub repository linked" checked={Boolean(formState.githubUrl.trim())} />
                <ChecklistRow label="x-api-key added" checked={Boolean(formState.apiKey.trim())} />
              </div>
            </section>

            <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef4ff] text-[#1d4ed8]">
                  <Rocket className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-lg font-semibold text-slate-900">GitHub Package</p>
                  <p className="text-sm text-slate-500">Required repository items for submission.</p>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                {repoFiles.map((file) => (
                  <FileChecklistRow key={file} label={file} />
                ))}
              </div>
            </section>

            <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef4ff] text-[#1d4ed8]">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-lg font-semibold text-slate-900">README Minimum</p>
                  <p className="text-sm text-slate-500">Core sections expected in the repository guide.</p>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                {readmeChecklist.map((item) => (
                  <InfoRow key={item} text={item} />
                ))}
              </div>
            </section>
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-[0.92fr,1.08fr]">
          <section className="space-y-6">
            <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef4ff] text-[#1d4ed8]">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-lg font-semibold text-slate-900">REST API Contract</p>
                  <p className="text-sm text-slate-500">The public API contract exposed for evaluator testing.</p>
                </div>
              </div>

              <div className="mt-6 grid gap-4">
                <SurfaceRow label="Public endpoint" value={endpointPreview} />
                <SurfaceRow label="Authentication" value="Header: x-api-key: YOUR_SECRET_API_KEY" />
                <SurfaceRow label="Payload type" value="JSON request body with Base64-encoded file data" />
                <SurfaceRow label="Supported file types" value="pdf, docx, image" />
              </div>

              <div className="mt-6 grid gap-6 lg:grid-cols-2">
                <FieldGroup title="Request Fields" rows={requestFields} />
                <FieldGroup title="Response Fields" rows={responseFields} />
              </div>
            </section>

            <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef4ff] text-[#1d4ed8]">
                  <Clock3 className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-lg font-semibold text-slate-900">Code Review Guardrails</p>
                  <p className="text-sm text-slate-500">The evaluator will focus on real extraction behavior, not staged outputs.</p>
                </div>
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-2">
                <ReviewCard title="Acceptable" items={reviewGuidelines.acceptable} tone="good" />
                <ReviewCard title="Unacceptable" items={reviewGuidelines.unacceptable} tone="bad" />
              </div>
            </section>
          </section>

          <section className="space-y-6">
            <CodePanel title="cURL Example" code={curlExample} />
            <CodePanel title="Request Body Example" code={JSON.stringify(sampleRequest, null, 2)} />
            <CodePanel title="Success Response Example" code={responseExample} />
          </section>
        </section>

        <section className="grid gap-6 xl:grid-cols-[0.95fr,1.05fr]">
          <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef4ff] text-[#1d4ed8]">
                <TerminalSquare className="h-5 w-5" />
              </div>
              <div>
                <p className="text-lg font-semibold text-slate-900">Implementation Snapshot</p>
                <p className="text-sm text-slate-500">A quick portal summary of the live package.</p>
              </div>
            </div>

            <div className="mt-6 space-y-4">
              <SurfaceRow label="Submission fields completed" value={`${completedRequiredFields}/${REQUIRED_FIELDS}`} />
              <SurfaceRow label="Saved package status" value={isSubmitted ? "Ready for evaluator review" : "Draft"} />
              <SurfaceRow label="Documents analyzed in workspace" value={String(documents.length)} />
              <SurfaceRow label="Latest demo file" value={selectedDocument?.original_name ?? "No demo file uploaded"} />
            </div>
          </section>

          <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef4ff] text-[#1d4ed8]">
                <MessageSquareText className="h-5 w-5" />
              </div>
              <div>
                <p className="text-lg font-semibold text-slate-900">Live Analysis Demo</p>
                <p className="text-sm text-slate-500">Use the existing product flow to show summary, entity extraction, and grounded answers.</p>
              </div>
            </div>

            {selectedDocument ? (
              <div className={`mt-6 space-y-6 ${isPending ? "opacity-80 transition" : ""}`}>
                <div className="rounded-[24px] border border-slate-200 bg-slate-50 px-5 py-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{selectedDocument.original_name}</p>
                      <p className="mt-1 text-sm text-slate-500">
                        {selectedDocument.processing_status === "completed"
                          ? "The uploaded document has been analyzed and is ready for review."
                          : selectedDocument.processing_status === "failed"
                            ? "Processing failed. Upload another file after correcting the issue."
                            : "Processing is still in progress."}
                      </p>
                    </div>
                    <StatusBadge status={selectedDocument.processing_status} />
                  </div>

                  {selectedDocument.processing_error ? (
                    <div className="mt-4 rounded-[18px] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                      {selectedDocument.processing_error}
                    </div>
                  ) : null}

                  <div className="mt-5 grid gap-4 md:grid-cols-2">
                    <SummaryPanel title="Summary" value={selectedDocument.summary ?? "Summary will appear once processing completes."} />
                    <SummaryPanel title="Sentiment" value={selectedDocument.sentiment ?? "Pending"} />
                  </div>

                  <div className="mt-5">
                    <p className="text-sm font-semibold text-slate-900">Entity highlights</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {entityGroups.length === 0 ? (
                        <span className="rounded-full bg-white px-3 py-2 text-sm text-slate-500 ring-1 ring-slate-200">
                          Entity extraction results will appear here.
                        </span>
                      ) : (
                        entityGroups.map(([label, values]) => (
                          <span key={label} className="rounded-full bg-white px-3 py-2 text-sm text-slate-700 ring-1 ring-slate-200">
                            <span className="font-semibold text-slate-900">{titleize(label)}:</span> {values.slice(0, 2).join(", ")}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                <div className="rounded-[24px] border border-slate-200 bg-slate-50 px-5 py-5">
                  <p className="text-sm font-semibold text-slate-900">Evaluator Q&A</p>
                  <p className="mt-1 text-sm text-slate-500">Ask a grounded question against the uploaded demo document.</p>

                  <div className="mt-4 flex flex-col gap-3">
                    <textarea
                      value={question}
                      onChange={(event) => setQuestion(event.target.value)}
                      placeholder="Ask about dates, organizations, people, obligations, or extracted financial values."
                      className="min-h-[118px] rounded-[22px] border border-slate-200 bg-white px-4 py-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#2563eb]"
                      disabled={selectedDocument.processing_status !== "completed" || isAsking}
                    />

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-sm text-slate-500">
                        Answers are grounded in the extracted source text and appended to the document history.
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleAsk()}
                        disabled={selectedDocument.processing_status !== "completed" || isAsking || question.trim().length < 3}
                        className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1d4ed8] px-5 py-3 text-sm font-semibold text-white transition hover:translate-y-[-1px] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isAsking ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
                        {isAsking ? "Analyzing..." : "Ask document"}
                      </button>
                    </div>
                  </div>

                  {latestAnswer ? (
                    <div className="mt-5 rounded-[22px] border border-slate-200 bg-white px-4 py-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Latest answer</p>
                      <p className="mt-3 text-sm font-semibold text-slate-900">{latestAnswer.question}</p>
                      <p className="mt-2 text-sm leading-7 text-slate-600">{latestAnswer.answer}</p>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="mt-6 rounded-[24px] border border-dashed border-slate-200 bg-slate-50 px-6 py-10 text-center text-sm text-slate-500">
                Upload a demo document to activate the live analysis panel.
              </div>
            )}
          </section>
        </section>
      </main>
    </div>
  );
}

function BrandMark() {
  return (
    <div className="flex items-center gap-4">
      <div className="flex h-[58px] w-[58px] items-center justify-center rounded-full bg-[#22c55e] text-[2rem] font-black leading-none text-white shadow-[0_12px_25px_rgba(34,197,94,0.25)]">
        g
      </div>
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[2rem] font-black tracking-[-0.05em] text-[#111827]">GUVI</span>
          <span className="hidden h-9 w-px bg-slate-300 sm:block" />
          <span className="text-[2.35rem] font-black italic tracking-[-0.08em] text-[#0f67c6]">HCL</span>
        </div>
        <p className="mt-1 pl-1 text-[0.62rem] font-semibold uppercase tracking-[0.5em] text-slate-500">Skill Up. Level Up</p>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-[24px] bg-[rgba(255,255,255,0.12)] px-5 py-5 backdrop-blur-sm">
      <div className="flex items-start justify-between gap-4">
        <Icon className="mt-1 h-5 w-5 text-blue-200" />
        <div className="text-right">
          <p className="text-2xl font-semibold tracking-[-0.04em] text-white sm:text-3xl">{value}</p>
          <p className="mt-1 text-xs tracking-[0.18em] text-blue-100">{label}</p>
        </div>
      </div>
    </div>
  );
}

function BriefCard({
  title,
  description,
  items,
}: {
  title: string;
  description: string;
  items: string[];
}) {
  return (
    <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
      <h2 className="text-xl font-semibold tracking-[-0.03em] text-slate-900">{title}</h2>
      <p className="mt-3 text-sm leading-7 text-slate-600">{description}</p>
      <div className="mt-5 space-y-3">
        {items.map((item) => (
          <InfoRow key={item} text={item} />
        ))}
      </div>
    </article>
  );
}

function FormField({
  icon: Icon,
  label,
  placeholder,
  value,
  required = false,
  multiline = false,
  onChange,
}: {
  icon: LucideIcon;
  label: string;
  placeholder: string;
  value: string;
  required?: boolean;
  multiline?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-3">
      <label className="flex items-center gap-3 text-xl font-medium tracking-[-0.02em] text-slate-900">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#eef4ff] text-[#1d4ed8]">
          <Icon className="h-5 w-5" />
        </div>
        <span>
          {label}
          {required ? <span className="ml-1 text-rose-500">*</span> : null}
        </span>
      </label>

      {multiline ? (
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="min-h-[132px] w-full rounded-[20px] border border-slate-200 bg-white px-5 py-4 text-lg text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#2563eb]"
        />
      ) : (
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="h-[58px] w-full rounded-[20px] border border-slate-200 bg-white px-5 text-lg text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#2563eb]"
        />
      )}
    </div>
  );
}

function ChecklistRow({ label, checked }: { label: string; checked: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-4">
      <span className="text-sm font-medium text-slate-700">{label}</span>
      {checked ? (
        <CheckCircle2 className="h-5 w-5 text-emerald-500" />
      ) : (
        <Clock3 className="h-5 w-5 text-slate-400" />
      )}
    </div>
  );
}

function FileChecklistRow({ label }: { label: string }) {
  return (
    <div className="rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-4">
      <p className="text-sm font-semibold text-slate-900">{label}</p>
    </div>
  );
}

function InfoRow({ text }: { text: string }) {
  return (
    <div className="flex gap-3 rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-4">
      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#2563eb]" />
      <p className="text-sm leading-6 text-slate-600">{text}</p>
    </div>
  );
}

function SurfaceRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[20px] border border-slate-200 bg-slate-50 px-4 py-4">
      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">{label}</p>
      <p className="mt-2 text-sm font-semibold break-words text-slate-900">{value}</p>
    </div>
  );
}

function FieldGroup({
  title,
  rows,
}: {
  title: string;
  rows: Array<{ field: string; description: string }>;
}) {
  return (
    <div className="rounded-[24px] border border-slate-200 bg-slate-50 px-4 py-4">
      <p className="text-sm font-semibold text-slate-900">{title}</p>
      <div className="mt-4 space-y-3">
        {rows.map((row) => (
          <div key={row.field} className="rounded-[18px] bg-white px-4 py-3 ring-1 ring-slate-200">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">{row.field}</p>
            <p className="mt-2 text-sm leading-6 text-slate-600">{row.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function ReviewCard({
  title,
  items,
  tone,
}: {
  title: string;
  items: string[];
  tone: "good" | "bad";
}) {
  const toneClasses =
    tone === "good"
      ? "border-emerald-200 bg-emerald-50/70"
      : "border-rose-200 bg-rose-50/70";

  const iconClasses = tone === "good" ? "text-emerald-600" : "text-rose-600";

  return (
    <div className={`rounded-[24px] border px-4 py-4 ${toneClasses}`}>
      <p className="text-sm font-semibold text-slate-900">{title}</p>
      <div className="mt-4 space-y-3">
        {items.map((item) => (
          <div key={item} className="flex gap-3 rounded-[18px] bg-white/80 px-4 py-3 ring-1 ring-black/5">
            <CheckCircle2 className={`mt-0.5 h-5 w-5 shrink-0 ${iconClasses}`} />
            <p className="text-sm leading-6 text-slate-600">{item}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function CodePanel({ title, code }: { title: string; code: string }) {
  return (
    <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
      <p className="text-lg font-semibold text-slate-900">{title}</p>
      <div className="mt-4 overflow-x-auto rounded-[22px] bg-slate-950 px-5 py-5 text-sm leading-7 text-slate-100">
        <pre className="whitespace-pre-wrap font-mono">{code}</pre>
      </div>
    </section>
  );
}

function SummaryPanel({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-[22px] bg-white px-4 py-4 ring-1 ring-slate-200">
      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">{title}</p>
      <p className="mt-3 text-sm leading-7 text-slate-700">{value}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const classes =
    status === "completed"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : status === "failed"
        ? "border-rose-200 bg-rose-50 text-rose-700"
        : "border-amber-200 bg-amber-50 text-amber-700";

  const label = status.charAt(0).toUpperCase() + status.slice(1);

  return (
    <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] ${classes}`}>
      {label}
    </span>
  );
}

function titleize(value: string) {
  return value
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

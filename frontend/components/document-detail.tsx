import type { DocumentDetail as DocumentDetailType } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { StatusPill } from "@/components/status-pill";

interface DocumentDetailProps {
  document: DocumentDetailType | null;
  question: string;
  onQuestionChange: (value: string) => void;
  onAsk: () => Promise<void>;
  isAsking: boolean;
}

function EntityBlock({ label, values }: { label: string; values: string[] }) {
  return (
    <div className="rounded-[22px] border border-slate-200 bg-slate-50/80 p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">{label}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {values.length === 0 ? (
          <span className="text-sm text-slate-500">No items detected.</span>
        ) : (
          values.map((value) => (
            <span key={`${label}-${value}`} className="rounded-full bg-white px-3 py-1 text-sm text-slate-700 ring-1 ring-slate-200">
              {value}
            </span>
          ))
        )}
      </div>
    </div>
  );
}

export function DocumentDetail({
  document,
  question,
  onQuestionChange,
  onAsk,
  isAsking,
}: DocumentDetailProps) {
  if (!document) {
    return (
      <section className="rounded-[32px] border border-white/70 bg-white/90 p-10 shadow-lg backdrop-blur">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-electric">Workspace</p>
        <h2 className="mt-3 text-3xl font-semibold text-ink">Your analysis surface is ready</h2>
        <p className="mt-4 max-w-2xl text-base text-slate-600">
          Upload a contract, report, invoice, or scanned image to see extracted text, entities, summaries, and grounded Q&A in one place.
        </p>
      </section>
    );
  }

  const entityGroups = [
    { label: "Names", values: document.entities.names ?? [] },
    { label: "Dates", values: document.entities.dates ?? [] },
    { label: "Emails", values: document.entities.emails ?? [] },
    { label: "Phones", values: document.entities.phones ?? [] },
  ];
  const overviewText =
    document.processing_status === "completed"
      ? "Analysis completed. Review the AI-generated summary, structured extraction, and grounded answers below."
      : document.processing_status === "failed"
        ? "Processing failed. Review the error details and upload the document again after fixing the issue."
        : "Analysis is still running. The summary and extracted insights will appear here once processing finishes.";

  return (
    <section className="space-y-6">
      <div className="rounded-[32px] border border-white/70 bg-white/92 p-6 shadow-lg backdrop-blur">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-electric">Document overview</p>
              <StatusPill status={document.processing_status} />
            </div>
            <h2 className="mt-3 text-3xl font-semibold text-ink">{document.original_name}</h2>
            <p className="mt-3 text-base leading-7 text-slate-600">{overviewText}</p>
          </div>

          <div className="grid gap-3 rounded-[24px] bg-slate-50 p-4 text-sm text-slate-600 sm:grid-cols-2 lg:min-w-[280px]">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Created</p>
              <p className="mt-1 font-medium text-ink">{formatDate(document.created_at)}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Pages</p>
              <p className="mt-1 font-medium text-ink">{document.page_count ?? "N/A"}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Processing</p>
              <p className="mt-1 font-medium text-ink">{document.used_ocr ? "OCR + parsing" : "Direct parsing"}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-slate-400">AI engine</p>
              <p className="mt-1 font-medium capitalize text-ink">{document.ai_provider ?? "local fallback"}</p>
            </div>
            {document.sentiment ? (
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Sentiment</p>
                <p className={`mt-1 font-medium ${getSentimentColor(document.sentiment)}`}>
                  {document.sentiment}
                </p>
              </div>
            ) : null}
          </div>
        </div>

        {document.processing_error ? (
          <div className="mt-6 rounded-[22px] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {document.processing_error}
          </div>
        ) : null}

        <div className="mt-6 flex flex-wrap gap-2">
          {document.keywords.length === 0 ? (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-500">Keywords will appear here.</span>
          ) : (
            document.keywords.map((keyword) => (
              <span key={keyword} className="rounded-full bg-[linear-gradient(135deg,rgba(45,105,255,0.12),rgba(127,231,255,0.18))] px-3 py-1 text-sm font-medium text-electric">
                {keyword}
              </span>
            ))
          )}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.15fr,0.85fr]">
        <div className="space-y-6">
          <div className="rounded-[30px] border border-white/70 bg-white/92 p-6 shadow-lg backdrop-blur">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-500">Question answering</p>
                <h3 className="mt-2 text-2xl font-semibold text-ink">Ask this document anything</h3>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-3">
              <textarea
                value={question}
                onChange={(event) => onQuestionChange(event.target.value)}
                placeholder="What is the renewal date, who signed this agreement, or which emails are mentioned?"
                className="min-h-[120px] rounded-[24px] border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-ink outline-none ring-0 transition placeholder:text-slate-400 focus:border-electric"
                disabled={document.processing_status !== "completed" || isAsking}
              />
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-500">
                  Answers are grounded in the extracted text and return supporting excerpts.
                </p>
                <button
                  type="button"
                  onClick={() => void onAsk()}
                  disabled={document.processing_status !== "completed" || isAsking || question.trim().length < 3}
                  className="rounded-full bg-[linear-gradient(135deg,#2d69ff_0%,#1f54d7_50%,#7fe7ff_140%)] px-5 py-3 text-sm font-semibold text-white shadow-glow transition hover:translate-y-[-1px] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isAsking ? "Analyzing..." : "Ask document"}
                </button>
              </div>
            </div>

            <div className="mt-6 space-y-4">
              {document.qa_history.length === 0 ? (
                <div className="rounded-[24px] border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
                  No questions asked yet. Try a grounded question once processing is complete.
                </div>
              ) : (
                document.qa_history.map((item) => (
                  <article key={item.id} className="rounded-[24px] border border-slate-200 bg-slate-50/85 p-5">
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-electric">Question</p>
                    <p className="mt-2 text-base font-medium text-ink">{item.question}</p>
                    <p className="mt-4 text-sm leading-7 text-slate-700">{item.answer}</p>
                    <div className="mt-4 space-y-2">
                      {item.citations.map((citation) => (
                        <div key={`${item.id}-${citation.label}`} className="rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200">
                          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">{citation.label}</p>
                          <p className="mt-1 text-sm text-slate-600">{citation.excerpt}</p>
                        </div>
                      ))}
                    </div>
                  </article>
                ))
              )}
            </div>
          </div>

          <div className="rounded-[30px] border border-white/70 bg-white/92 p-6 shadow-lg backdrop-blur">
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-500">Extracted text</p>
            <h3 className="mt-2 text-2xl font-semibold text-ink">Parsed source content</h3>
            <div className="mt-5 max-h-[420px] overflow-y-auto rounded-[24px] bg-slate-950 px-5 py-5 text-sm leading-7 text-slate-100 shadow-inner">
              <pre className="whitespace-pre-wrap font-mono">
                {document.extracted_text?.trim() || "No extracted text available."}
              </pre>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-[30px] border border-white/70 bg-white/92 p-6 shadow-lg backdrop-blur">
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-500">Summary</p>
            <h3 className="mt-2 text-2xl font-semibold text-ink">AI-generated overview</h3>
            <p className="mt-2 text-sm text-slate-500">AI-generated summary of the document content.</p>
            <div className="mt-5 rounded-[24px] bg-slate-50 px-5 py-5 text-sm leading-7 text-slate-700 ring-1 ring-slate-200/80">
              {document.summary ?? "Summary pending. Once processing completes, the model-generated overview will appear here."}
            </div>
          </div>

          <div className="rounded-[30px] border border-white/70 bg-white/92 p-6 shadow-lg backdrop-blur">
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-500">Entities</p>
            <h3 className="mt-2 text-2xl font-semibold text-ink">Structured extraction</h3>
            <div className="mt-5 grid gap-4">
              {entityGroups.map((group) => (
                <EntityBlock key={group.label} label={group.label} values={group.values} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function getSentimentColor(sentiment: string | undefined): string {
  switch (sentiment) {
    case "Positive":
      return "text-green-600";
    case "Negative":
      return "text-red-600";
    case "Neutral":
    default:
      return "text-slate-700";
  }
}

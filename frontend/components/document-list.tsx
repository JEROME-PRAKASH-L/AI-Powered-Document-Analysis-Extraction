import type { DocumentListItem } from "@/lib/types";
import { formatBytes, formatDate, truncate } from "@/lib/utils";
import { StatusPill } from "@/components/status-pill";

interface DocumentListProps {
  documents: DocumentListItem[];
  selectedId: string | null;
  onSelect: (documentId: string) => Promise<void>;
}

export function DocumentList({ documents, selectedId, onSelect }: DocumentListProps) {
  return (
    <section className="rounded-[28px] border border-white/70 bg-white/85 p-5 shadow-lg backdrop-blur">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-500">History</p>
          <h2 className="mt-2 text-xl font-semibold text-ink">Recent files</h2>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
          {documents.length} total
        </span>
      </div>

      <div className="space-y-3">
        {documents.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
            Upload a document to start building your searchable history.
          </div>
        ) : (
          documents.map((document) => {
            const active = document.id === selectedId;
            return (
              <button
                key={document.id}
                type="button"
                onClick={() => void onSelect(document.id)}
                className={`w-full rounded-[22px] border px-4 py-4 text-left transition ${
                  active
                    ? "border-electric bg-[linear-gradient(180deg,rgba(45,105,255,0.10),rgba(127,231,255,0.08))] shadow-md"
                    : "border-slate-200 bg-white hover:border-electric/40 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{document.original_name}</p>
                    <p className="mt-1 text-xs uppercase tracking-[0.18em] text-slate-400">
                      {document.extension.replace(".", "")} • {formatBytes(document.file_size)}
                    </p>
                  </div>
                  <StatusPill status={document.processing_status} />
                </div>

                <p className="mt-3 text-sm text-slate-600">{truncate(document.summary, 110)}</p>

                <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                  <span>{document.used_ocr ? "OCR enabled" : "Native text"}</span>
                  <span>{formatDate(document.created_at)}</span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}


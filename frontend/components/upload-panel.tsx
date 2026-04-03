interface UploadPanelProps {
  isUploading: boolean;
  onUpload: (file: File) => Promise<void>;
}

export function UploadPanel({ isUploading, onUpload }: UploadPanelProps) {
  const handleFiles = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) {
      return;
    }
    await onUpload(file);
  };

  return (
    <section className="rounded-[28px] border border-white/70 bg-white/90 p-6 shadow-glow backdrop-blur">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-electric">Upload</p>
          <h2 className="mt-2 text-2xl font-semibold text-ink">Drop in a document</h2>
        </div>
        <div className="rounded-2xl bg-[linear-gradient(135deg,#2d69ff_0%,#7fe7ff_100%)] px-3 py-2 text-xs font-semibold text-white">
          OCR + AI
        </div>
      </div>

      <label className="group flex cursor-pointer flex-col items-center justify-center rounded-[24px] border border-dashed border-electric/30 bg-[linear-gradient(180deg,rgba(45,105,255,0.06),rgba(127,231,255,0.08))] px-6 py-10 text-center transition hover:border-electric/60 hover:bg-[linear-gradient(180deg,rgba(45,105,255,0.10),rgba(127,231,255,0.12))]">
        <input
          className="hidden"
          type="file"
          accept=".pdf,.docx,.png,.jpg,.jpeg"
          onChange={async (event) => {
            const input = event.currentTarget;
            await handleFiles(input.files);
            // Reset the input value after upload completes
            if (input) {
              input.value = "";
            }
          }}
          disabled={isUploading}
        />
        <div className="rounded-2xl bg-white px-4 py-2 text-sm font-semibold text-electric shadow-sm">
          {isUploading ? "Uploading..." : "Choose file"}
        </div>
        <p className="mt-4 max-w-sm text-sm text-slate-600">
          Supports PDF, DOCX, PNG, JPG, and JPEG. Scanned files are routed through OCR before analysis.
        </p>
      </label>

      <div className="mt-5 flex flex-wrap gap-2 text-xs text-slate-600">
        <span className="rounded-full bg-slate-100 px-3 py-1">Entity extraction</span>
        <span className="rounded-full bg-slate-100 px-3 py-1">Summaries</span>
        <span className="rounded-full bg-slate-100 px-3 py-1">Document Q&A</span>
      </div>
    </section>
  );
}


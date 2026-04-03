import type { AskResponse, DocumentDetail, DocumentListItem, UploadResponse } from "@/lib/types";

const API_BASE_URL = "";

function getApiUnavailableMessage() {
  return "Unable to reach the document API. Make sure the Next.js app is running and its /api proxy can reach the FastAPI backend.";
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
        ...init?.headers,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      let errorMessage = `Request failed with status ${response.status}`;
      try {
        const payload = (await response.json()) as { detail?: string } | null;
        if (payload?.detail) {
          errorMessage = payload.detail;
        }
      } catch {
        // Response is not JSON, use default error message
      }
      throw new Error(errorMessage);
    }

    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(getApiUnavailableMessage());
    }

    if (error instanceof Error) {
      throw error;
    }

    throw new Error(getApiUnavailableMessage());
  }
}

export function fetchDocuments(): Promise<DocumentListItem[]> {
  return request<DocumentListItem[]>("/api/documents");
}

export function fetchDocument(documentId: string): Promise<DocumentDetail> {
  return request<DocumentDetail>(`/api/documents/${documentId}`);
}

export function uploadDocument(file: File): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append("file", file);
  return request<UploadResponse>("/api/documents/upload", {
    method: "POST",
    body: formData,
  });
}

export function askQuestion(documentId: string, question: string): Promise<AskResponse> {
  return request<AskResponse>(`/api/documents/${documentId}/ask`, {
    method: "POST",
    body: JSON.stringify({ question }),
  });
}

import { AxiosError } from "axios";

import { ApiErrorPayload } from "@/shared/types/api";

export const normalizeApiError = (error: unknown): ApiErrorPayload => {
  if (error instanceof AxiosError) {
    const status = error.response?.status ?? 500;
    const responseData = error.response?.data as
      | { detail?: string; message?: string; error?: string }
      | Record<string, unknown>
      | undefined;
    const objectMessage =
      responseData && typeof responseData === "object"
        ? Object.entries(responseData)
            .map(([key, value]) => {
              if (Array.isArray(value)) return `${key}: ${value.join(", ")}`;
              if (typeof value === "string") return `${key}: ${value}`;
              return null;
            })
            .filter(Boolean)
            .join(" | ")
        : null;
    const detailMessage = typeof responseData?.detail === "string" ? responseData.detail : null;
    const genericMessage = typeof responseData?.message === "string" ? responseData.message : null;
    const errorMessage = typeof responseData?.error === "string" ? responseData.error : null;
    const message =
      detailMessage ??
      genericMessage ??
      errorMessage ??
      objectMessage ??
      error.message ??
      "Une erreur inattendue est survenue.";

    return {
      message,
      status,
      details: error.response?.data,
    };
  }

  return {
    message: "Une erreur inattendue est survenue.",
    status: 500,
  };
};

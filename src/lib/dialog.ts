"use client";

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmText?: string;
  danger?: boolean;
}

/** In-app confirmation (replaces the browser's confirm box). Resolves true when the user confirms. */
export function confirmDialog(opts: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    window.dispatchEvent(new CustomEvent("lumen-confirm", { detail: { ...opts, resolve } }));
  });
}

let browserCsrfToken: string | null = null;

/**
 * Holds only the short-lived token issued by auth.access. It is intentionally
 * kept in module memory rather than storage so it cannot outlive the browser
 * session that received it.
 */
export function setBrowserCsrfToken(token: string | null): void {
  browserCsrfToken = token;
}

export function getBrowserCsrfToken(): string | null {
  return browserCsrfToken;
}

export function clearBrowserCsrfToken(): void {
  browserCsrfToken = null;
}

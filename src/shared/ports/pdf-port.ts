/**
 * Abstracts PDF rendering (quotes, contracts, invoices, ...), always
 * executed in a worker, never the request path (golden rule §2.6, ADR-007).
 */
export interface PdfRenderInput {
  templateKey: string;
  templateVersion: string;
  data: Record<string, unknown>;
}

export interface PdfPort {
  render(input: PdfRenderInput): Promise<Uint8Array>;
}

import type { PdfPort, PdfRenderInput } from "@/shared/ports/pdf-port";

/**
 * Real `PdfPort` adapter — HTML/CSS template + headless rendering worker, or
 * a managed HTML-to-PDF API, behind this port (architecture.md §11). Adapter
 * choice is an implementation detail deferred to Phase 3 (Production module,
 * where document generation first ships); this stub only fixes the seam.
 */
export class PdfRenderAdapter implements PdfPort {
  async render(_input: PdfRenderInput): Promise<Uint8Array> {
    throw new Error(
      "PdfRenderAdapter is not wired yet — implemented when the Production module ships PDF generation (architecture.md §11).",
    );
  }
}

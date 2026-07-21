import type { PdfPort, PdfRenderInput } from "@/shared/ports/pdf-port";

/** In-memory `PdfPort` fake for tests — returns a deterministic fake byte buffer. */
export class InMemoryPdfAdapter implements PdfPort {
  readonly rendered: PdfRenderInput[] = [];

  async render(input: PdfRenderInput): Promise<Uint8Array> {
    this.rendered.push(input);
    const marker = `FAKE-PDF:${input.templateKey}@${input.templateVersion}`;
    return new TextEncoder().encode(marker);
  }
}

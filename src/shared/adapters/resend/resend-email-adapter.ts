import type { EmailMessage, EmailPort } from "@/shared/ports/email-port";

/**
 * Real `EmailPort` adapter for Resend. Wiring (API key, dedicated sending
 * subdomain, retry/DLQ integration via QueuePort) is Phase 1 scope
 * (architecture.md §8.6 / build contract §8.6) — this stub only fixes the
 * shape of the seam so application code can already depend on `EmailPort`.
 */
export class ResendEmailAdapter implements EmailPort {
  async send(_message: EmailMessage): Promise<void> {
    throw new Error(
      "ResendEmailAdapter is not wired yet — implemented in Phase 1 (architecture.md §8.6).",
    );
  }
}

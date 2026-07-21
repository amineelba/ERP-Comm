import type { EmailMessage, EmailPort } from "@/shared/ports/email-port";

/** In-memory `EmailPort` fake for tests — records sends, enforces idempotency. */
export class InMemoryEmailAdapter implements EmailPort {
  private readonly sent = new Map<string, EmailMessage>();

  async send(message: EmailMessage): Promise<void> {
    if (this.sent.has(message.idempotencyKey)) {
      return; // idempotent no-op on retry, per golden rule §2.7
    }
    this.sent.set(message.idempotencyKey, message);
  }

  /** Test helper. */
  getSent(): EmailMessage[] {
    return [...this.sent.values()];
  }
}

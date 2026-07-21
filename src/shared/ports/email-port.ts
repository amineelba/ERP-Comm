/**
 * Abstracts transactional email (Resend) behind a port (ADR-007). Every send
 * carries an idempotency key because it will be triggered from a durable job,
 * which is at-least-once delivery (golden rule §2.7).
 */
export interface EmailMessage {
  to: string[];
  subject: string;
  html: string;
  text?: string;
  idempotencyKey: string;
}

export interface EmailPort {
  send(message: EmailMessage): Promise<void>;
}

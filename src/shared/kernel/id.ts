import { uuidv7 } from "uuidv7";

/** Every primary key is a time-ordered UUID v7 (Appendix A), generated in app code. */
export function newId(): string {
  return uuidv7();
}

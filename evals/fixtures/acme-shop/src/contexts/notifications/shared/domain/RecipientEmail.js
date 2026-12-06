import { InvalidRecipientEmailError } from "./InvalidRecipientEmailError.js";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class RecipientEmail {
  constructor(value) {
    if (typeof value !== "string" || !EMAIL.test(value)) throw new InvalidRecipientEmailError(value);
    this.value = value;
  }

  equals(other) {
    return other instanceof RecipientEmail && other.value === this.value;
  }
}

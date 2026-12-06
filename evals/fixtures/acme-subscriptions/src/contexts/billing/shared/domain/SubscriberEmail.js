import { InvalidSubscriberEmailError } from "./InvalidSubscriberEmailError.js";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class SubscriberEmail {
  constructor(value) {
    if (typeof value !== "string" || !EMAIL.test(value)) {
      throw new InvalidSubscriberEmailError(value);
    }
    this.value = value;
  }

  equals(other) {
    return other instanceof SubscriberEmail && other.value === this.value;
  }
}

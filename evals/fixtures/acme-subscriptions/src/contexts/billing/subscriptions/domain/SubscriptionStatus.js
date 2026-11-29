import { InvalidSubscriptionStatusError } from "./InvalidSubscriptionStatusError.js";

const ALLOWED_STATUSES = new Set(["active", "canceled"]);

export class SubscriptionStatus {
  constructor(value) {
    if (typeof value !== "string" || !ALLOWED_STATUSES.has(value)) {
      throw new InvalidSubscriptionStatusError(value);
    }
    this.value = value;
  }

  isActive() {
    return this.value === "active";
  }

  equals(other) {
    return other instanceof SubscriptionStatus && other.value === this.value;
  }
}

import { InvalidBillingIntervalError } from "./InvalidBillingIntervalError.js";

const ALLOWED_INTERVALS = new Set(["monthly", "annual"]);

export class BillingInterval {
  constructor(value) {
    if (typeof value !== "string" || !ALLOWED_INTERVALS.has(value)) {
      throw new InvalidBillingIntervalError(value);
    }
    this.value = value;
  }

  equals(other) {
    return other instanceof BillingInterval && other.value === this.value;
  }
}

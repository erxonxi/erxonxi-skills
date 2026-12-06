import { InvalidActivitySummaryError } from "./InvalidActivitySummaryError.js";

export class ActivitySummary {
  constructor(value) {
    if (typeof value !== "string" || value.trim() === "") throw new InvalidActivitySummaryError(value);
    this.value = value;
  }
}

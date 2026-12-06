import { InvalidPlanStatusError } from "./InvalidPlanStatusError.js";

const ALLOWED_STATUSES = new Set(["active", "archived"]);

export class PlanStatus {
  constructor(value) {
    if (typeof value !== "string" || !ALLOWED_STATUSES.has(value)) {
      throw new InvalidPlanStatusError(value);
    }
    this.value = value;
  }

  isActive() {
    return this.value === "active";
  }

  equals(other) {
    return other instanceof PlanStatus && other.value === this.value;
  }
}

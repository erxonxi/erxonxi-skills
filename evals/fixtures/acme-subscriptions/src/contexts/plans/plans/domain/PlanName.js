import { InvalidPlanNameError } from "./InvalidPlanNameError.js";

const MAX_LENGTH = 80;

export class PlanName {
  constructor(value) {
    if (typeof value !== "string" || value.trim() === "" || value.length > MAX_LENGTH) {
      throw new InvalidPlanNameError(value);
    }
    this.value = value;
  }

  equals(other) {
    return other instanceof PlanName && other.value === this.value;
  }
}

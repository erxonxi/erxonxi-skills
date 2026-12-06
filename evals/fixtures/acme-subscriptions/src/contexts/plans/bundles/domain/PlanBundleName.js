import { InvalidPlanBundleNameError } from "./InvalidPlanBundleNameError.js";

const MAX_LENGTH = 80;

export class PlanBundleName {
  constructor(value) {
    if (typeof value !== "string" || value.trim() === "" || value.length > MAX_LENGTH) {
      throw new InvalidPlanBundleNameError(value);
    }
    this.value = value;
  }

  equals(other) {
    return other instanceof PlanBundleName && other.value === this.value;
  }
}

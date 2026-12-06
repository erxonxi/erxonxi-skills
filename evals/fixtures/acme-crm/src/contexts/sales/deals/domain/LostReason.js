import { DomainError } from "../../../shared/domain/DomainError.js";

export class InvalidLostReasonError extends DomainError {
  constructor(value) {
    super(`<${value}> is not a valid lost reason`);
    this.value = value;
  }
}

export class LostReason {
  constructor(value) {
    if (typeof value !== "string" || value.trim() === "") throw new InvalidLostReasonError(value);
    this.value = value;
  }
}

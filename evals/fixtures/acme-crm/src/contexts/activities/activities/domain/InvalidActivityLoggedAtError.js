import { DomainError } from "../../../shared/domain/DomainError.js";

export class InvalidActivityLoggedAtError extends DomainError {
  constructor(value) {
    super(`<${value}> is not a valid activity timestamp`);
    this.value = value;
  }
}

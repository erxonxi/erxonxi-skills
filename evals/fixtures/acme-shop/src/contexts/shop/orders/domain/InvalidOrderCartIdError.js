import { DomainError } from "../../../shared/domain/DomainError.js";

export class InvalidOrderCartIdError extends DomainError {
  constructor(value) {
    super(`<${value}> is not a valid order cart id`);
    this.value = value;
  }
}

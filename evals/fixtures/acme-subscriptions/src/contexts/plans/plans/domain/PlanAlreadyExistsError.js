import { DomainError } from "../../../shared/domain/DomainError.js";

export class PlanAlreadyExistsError extends DomainError {
  constructor(id) {
    super(`Plan <${id}> already exists with different content`);
    this.id = id;
  }
}

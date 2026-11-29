import { DomainError } from "../../../shared/domain/DomainError.js";

export class PlanBundleAlreadyExistsError extends DomainError {
  constructor(id) {
    super(`Plan bundle <${id}> already exists with different content`);
    this.id = id;
  }
}

import { DomainError } from "../../../shared/domain/DomainError.js";

export class PlanBundleDoesNotExistError extends DomainError {
  constructor(id) {
    super(`Plan bundle <${id}> does not exist`);
    this.id = id;
  }
}

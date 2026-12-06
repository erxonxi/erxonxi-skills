import { DomainError } from "../../../shared/domain/DomainError.js";

export class PlanArchivedError extends DomainError {
  constructor(id) {
    super(`Plan <${id}> is archived and cannot be repriced`);
    this.id = id;
  }
}

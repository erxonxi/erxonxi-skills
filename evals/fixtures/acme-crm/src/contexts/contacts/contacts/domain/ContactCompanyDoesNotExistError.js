import { DomainError } from "../../../shared/domain/DomainError.js";

export class ContactCompanyDoesNotExistError extends DomainError {
  constructor(companyId) {
    super(`The company <${companyId}> does not exist`);
    this.companyId = companyId;
  }
}

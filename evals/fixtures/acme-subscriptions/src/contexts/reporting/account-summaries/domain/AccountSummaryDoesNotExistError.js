import { DomainError } from "../../../shared/domain/DomainError.js";

export class AccountSummaryDoesNotExistError extends DomainError {
  constructor(accountId) {
    super(`Account summary <${accountId}> does not exist`);
    this.accountId = accountId;
  }
}

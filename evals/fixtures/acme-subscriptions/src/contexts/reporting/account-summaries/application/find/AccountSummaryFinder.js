import { SummaryAccountId } from "../../domain/SummaryAccountId.js";
import { AccountSummaryDoesNotExistError } from "../../domain/AccountSummaryDoesNotExistError.js";

export class AccountSummaryFinder {
  constructor(repository) {
    this.repository = repository;
  }

  async find(accountId) {
    const summary = await this.repository.search(new SummaryAccountId(accountId));
    if (summary === null) {
      throw new AccountSummaryDoesNotExistError(accountId);
    }
    const primitives = summary.toPrimitives();
    return {
      accountId: primitives.accountId,
      activeSubscriptions: primitives.activeSubscriptions,
      totalActiveMrrCents: primitives.totalActiveMrrCents,
      currency: primitives.currency,
    };
  }
}

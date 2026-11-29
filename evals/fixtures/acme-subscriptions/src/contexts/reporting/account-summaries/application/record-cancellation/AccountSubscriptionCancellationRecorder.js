import { SummaryAccountId } from "../../domain/SummaryAccountId.js";

export class AccountSubscriptionCancellationRecorder {
  constructor(repository) {
    this.repository = repository;
  }

  async record(eventId, accountId, subscriptionId, version) {
    await this.repository.update(new SummaryAccountId(accountId), (summary) =>
      summary.recordCancellation(eventId, subscriptionId, version),
    );
  }
}

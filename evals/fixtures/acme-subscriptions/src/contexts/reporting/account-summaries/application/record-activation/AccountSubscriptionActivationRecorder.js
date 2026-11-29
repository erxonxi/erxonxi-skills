import { SummaryAccountId } from "../../domain/SummaryAccountId.js";

export class AccountSubscriptionActivationRecorder {
  constructor(repository) {
    this.repository = repository;
  }

  async record(eventId, accountId, subscriptionId, planId, planName, priceCents, currency, version, billingInterval) {
    await this.repository.update(new SummaryAccountId(accountId), (summary) =>
      summary.recordActivation(
        eventId, subscriptionId, planId, planName, priceCents, currency, version, billingInterval,
      ),
    );
  }
}

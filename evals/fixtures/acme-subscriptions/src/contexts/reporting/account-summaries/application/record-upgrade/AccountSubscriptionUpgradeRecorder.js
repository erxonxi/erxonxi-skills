import { SummaryAccountId } from "../../domain/SummaryAccountId.js";

export class AccountSubscriptionUpgradeRecorder {
  constructor(repository) {
    this.repository = repository;
  }

  async record(eventId, accountId, subscriptionId, newPlanId, newPlanName, priceCents, currency, version, billingInterval) {
    await this.repository.update(new SummaryAccountId(accountId), (summary) =>
      summary.recordUpgrade(
        eventId, subscriptionId, newPlanId, newPlanName, priceCents, currency, version, billingInterval,
      ),
    );
  }
}

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { AccountSubscriptionUpgradeRecorder } from "../../../../../../src/contexts/reporting/account-summaries/application/record-upgrade/AccountSubscriptionUpgradeRecorder.js";
import { AccountSubscriptionSummaryMother } from "../../domain/AccountSubscriptionSummaryMother.js";
import { MockAccountSubscriptionSummaryRepository } from "../../domain/MockAccountSubscriptionSummaryRepository.js";
import { UuidMother } from "../../../../shared/domain/UuidMother.js";

describe("AccountSubscriptionUpgradeRecorder should", () => {
  it("update active MRR when a subscription plan is upgraded", async () => {
    const repository = new MockAccountSubscriptionSummaryRepository();
    const accountId = UuidMother.create();
    const subscriptionId = UuidMother.create();
    const existing = AccountSubscriptionSummaryMother.withActiveSubscription({
      accountId,
      subscriptionId,
      priceCents: 2900,
    });
    repository.shouldSearch(existing);

    const upgradeEventId = UuidMother.create();
    const newPlanId = UuidMother.create();
    await new AccountSubscriptionUpgradeRecorder(repository).record(
      upgradeEventId,
      accountId,
      subscriptionId,
      newPlanId,
      "Enterprise",
      9900,
      "EUR",
    );

    assert.equal(repository.saved.length, 1);
    assert.equal(repository.saved[0].activeSubscriptionsCount(), 1);
    assert.equal(repository.saved[0].totalActiveMrrCents(), 9900);
  });
});

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { RecordUpgradeOnSubscriptionPlanUpgraded } from "../../../../../src/contexts/reporting/account-summaries/infrastructure/RecordUpgradeOnSubscriptionPlanUpgraded.js";
import { AccountSubscriptionUpgradeRecorder } from "../../../../../src/contexts/reporting/account-summaries/application/record-upgrade/AccountSubscriptionUpgradeRecorder.js";
import { InMemoryAccountSubscriptionSummaryRepository } from "../../../../../src/contexts/reporting/account-summaries/infrastructure/InMemoryAccountSubscriptionSummaryRepository.js";
import { SummaryAccountId } from "../../../../../src/contexts/reporting/account-summaries/domain/SummaryAccountId.js";
import { SubscriptionPlanUpgradedDomainEventMother } from "../../../billing/subscriptions/domain/SubscriptionPlanUpgradedDomainEventMother.js";
import { AccountSubscriptionSummaryMother } from "../domain/AccountSubscriptionSummaryMother.js";
import { MockAccountSubscriptionSummaryRepository } from "../domain/MockAccountSubscriptionSummaryRepository.js";
import { UuidMother } from "../../../shared/domain/UuidMother.js";

describe("RecordUpgradeOnSubscriptionPlanUpgraded should", () => {
  it("subscribe to acme.billing.subscription.plan_upgraded", () => {
    const subscriber = new RecordUpgradeOnSubscriptionPlanUpgraded(
      new AccountSubscriptionUpgradeRecorder(new MockAccountSubscriptionSummaryRepository()),
    );

    assert.deepEqual(subscriber.subscribedTo(), ["acme.billing.subscription.plan_upgraded"]);
  });

  it("update summary MRR once even if the upgrade event arrives twice", async () => {
    const repository = new InMemoryAccountSubscriptionSummaryRepository();
    const accountId = UuidMother.create();
    const subscriptionId = UuidMother.create();
    await repository.save(
      AccountSubscriptionSummaryMother.withActiveSubscription({
        accountId,
        subscriptionId,
        priceCents: 2900,
      }),
    );

    const subscriber = new RecordUpgradeOnSubscriptionPlanUpgraded(
      new AccountSubscriptionUpgradeRecorder(repository),
    );
    const event = SubscriptionPlanUpgradedDomainEventMother.create({
      aggregateId: subscriptionId,
      accountId,
      priceCents: 9900,
      currency: "EUR",
    });

    await subscriber.on(event);
    await subscriber.on(event);

    const summary = await repository.search(new SummaryAccountId(accountId));
    assert.equal(summary.activeSubscriptionsCount(), 1);
    assert.equal(summary.totalActiveMrrCents(), 9900);
  });
});

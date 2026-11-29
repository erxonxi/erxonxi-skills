import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { RecordActivationOnSubscriptionActivated } from "../../../../../src/contexts/reporting/account-summaries/infrastructure/RecordActivationOnSubscriptionActivated.js";
import { AccountSubscriptionActivationRecorder } from "../../../../../src/contexts/reporting/account-summaries/application/record-activation/AccountSubscriptionActivationRecorder.js";
import { InMemoryAccountSubscriptionSummaryRepository } from "../../../../../src/contexts/reporting/account-summaries/infrastructure/InMemoryAccountSubscriptionSummaryRepository.js";
import { SummaryAccountId } from "../../../../../src/contexts/reporting/account-summaries/domain/SummaryAccountId.js";
import { SubscriptionActivatedDomainEventMother } from "../../../billing/subscriptions/domain/SubscriptionActivatedDomainEventMother.js";
import { MockAccountSubscriptionSummaryRepository } from "../domain/MockAccountSubscriptionSummaryRepository.js";

describe("RecordActivationOnSubscriptionActivated should", () => {
  it("subscribe to acme.billing.subscription.activated", () => {
    const subscriber = new RecordActivationOnSubscriptionActivated(
      new AccountSubscriptionActivationRecorder(new MockAccountSubscriptionSummaryRepository()),
    );

    assert.deepEqual(subscriber.subscribedTo(), ["acme.billing.subscription.activated"]);
  });

  it("record activation into summary projection once even if the event arrives twice", async () => {
    const repository = new InMemoryAccountSubscriptionSummaryRepository();
    const subscriber = new RecordActivationOnSubscriptionActivated(
      new AccountSubscriptionActivationRecorder(repository),
    );
    const event = SubscriptionActivatedDomainEventMother.create({ priceCents: 2900, currency: "EUR" });

    await subscriber.on(event);
    await subscriber.on(event);

    const summary = await repository.search(new SummaryAccountId(event.accountId));
    assert.equal(summary.activeSubscriptionsCount(), 1);
    assert.equal(summary.totalActiveMrrCents(), 2900);
  });
});

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { RecordCancellationOnSubscriptionCanceled } from "../../../../../src/contexts/reporting/account-summaries/infrastructure/RecordCancellationOnSubscriptionCanceled.js";
import { AccountSubscriptionCancellationRecorder } from "../../../../../src/contexts/reporting/account-summaries/application/record-cancellation/AccountSubscriptionCancellationRecorder.js";
import { InMemoryAccountSubscriptionSummaryRepository } from "../../../../../src/contexts/reporting/account-summaries/infrastructure/InMemoryAccountSubscriptionSummaryRepository.js";
import { SummaryAccountId } from "../../../../../src/contexts/reporting/account-summaries/domain/SummaryAccountId.js";
import { SubscriptionCanceledDomainEventMother } from "../../../billing/subscriptions/domain/SubscriptionCanceledDomainEventMother.js";
import { AccountSubscriptionSummaryMother } from "../domain/AccountSubscriptionSummaryMother.js";
import { MockAccountSubscriptionSummaryRepository } from "../domain/MockAccountSubscriptionSummaryRepository.js";
import { UuidMother } from "../../../shared/domain/UuidMother.js";

describe("RecordCancellationOnSubscriptionCanceled should", () => {
  it("subscribe to acme.billing.subscription.canceled", () => {
    const subscriber = new RecordCancellationOnSubscriptionCanceled(
      new AccountSubscriptionCancellationRecorder(new MockAccountSubscriptionSummaryRepository()),
    );

    assert.deepEqual(subscriber.subscribedTo(), ["acme.billing.subscription.canceled"]);
  });

  it("decrement active subscriptions and MRR once even if the cancellation event arrives twice", async () => {
    const repository = new InMemoryAccountSubscriptionSummaryRepository();
    const accountId = UuidMother.create();
    const subscriptionId = UuidMother.create();
    await repository.save(
      AccountSubscriptionSummaryMother.withActiveSubscription({
        accountId,
        subscriptionId,
        priceCents: 4900,
      }),
    );

    const subscriber = new RecordCancellationOnSubscriptionCanceled(
      new AccountSubscriptionCancellationRecorder(repository),
    );
    const event = SubscriptionCanceledDomainEventMother.create({
      id: subscriptionId,
      accountId,
    });

    await subscriber.on(event);
    await subscriber.on(event);

    const summary = await repository.search(new SummaryAccountId(accountId));
    assert.equal(summary.activeSubscriptionsCount(), 0);
    assert.equal(summary.totalActiveMrrCents(), 0);
  });
});

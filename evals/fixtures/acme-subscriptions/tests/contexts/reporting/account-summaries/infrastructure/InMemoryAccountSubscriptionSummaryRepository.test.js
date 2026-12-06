import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { InMemoryAccountSubscriptionSummaryRepository } from "../../../../../src/contexts/reporting/account-summaries/infrastructure/InMemoryAccountSubscriptionSummaryRepository.js";
import { AccountSubscriptionSummaryMother } from "../domain/AccountSubscriptionSummaryMother.js";

import { RecordActivationOnSubscriptionActivated } from "../../../../../src/contexts/reporting/account-summaries/infrastructure/RecordActivationOnSubscriptionActivated.js";
import { AccountSubscriptionActivationRecorder } from "../../../../../src/contexts/reporting/account-summaries/application/record-activation/AccountSubscriptionActivationRecorder.js";
import { SubscriptionActivatedDomainEventMother } from "../../../billing/subscriptions/domain/SubscriptionActivatedDomainEventMother.js";

describe("InMemoryAccountSubscriptionSummaryRepository should", () => {
  it("save and search account summaries", async () => {
    const repository = new InMemoryAccountSubscriptionSummaryRepository();
    const summary = AccountSubscriptionSummaryMother.withActiveSubscription();

    assert.equal(await repository.search(summary.accountId), null);

    await repository.save(summary);
    const loaded = await repository.search(summary.accountId);

    assert.deepEqual(loaded.toPrimitives(), summary.toPrimitives());
  });

  it("write only once when the same activation arrives concurrently", async (t) => {
    const repository = new InMemoryAccountSubscriptionSummaryRepository();
    const subscriber = new RecordActivationOnSubscriptionActivated(new AccountSubscriptionActivationRecorder(repository));
    const event = SubscriptionActivatedDomainEventMother.create();
    const writes = t.mock.method(repository.summaries, "set");

    await Promise.all([subscriber.on(event), subscriber.on(event)]);

    assert.equal(writes.mock.callCount(), 1);
  });
});

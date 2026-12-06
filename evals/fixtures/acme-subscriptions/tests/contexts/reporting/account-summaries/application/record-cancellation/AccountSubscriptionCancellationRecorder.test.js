import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { AccountSubscriptionCancellationRecorder } from "../../../../../../src/contexts/reporting/account-summaries/application/record-cancellation/AccountSubscriptionCancellationRecorder.js";
import { AccountSubscriptionSummaryMother } from "../../domain/AccountSubscriptionSummaryMother.js";
import { MockAccountSubscriptionSummaryRepository } from "../../domain/MockAccountSubscriptionSummaryRepository.js";
import { UuidMother } from "../../../../shared/domain/UuidMother.js";

describe("AccountSubscriptionCancellationRecorder should", () => {
  it("remove canceled subscription from active count and MRR", async () => {
    const repository = new MockAccountSubscriptionSummaryRepository();
    const accountId = UuidMother.create();
    const subscriptionId = UuidMother.create();
    const existing = AccountSubscriptionSummaryMother.withActiveSubscription({
      accountId,
      subscriptionId,
      priceCents: 2900,
    });
    repository.shouldSearch(existing);

    await new AccountSubscriptionCancellationRecorder(repository).record(
      UuidMother.create(),
      accountId,
      subscriptionId,
    );

    assert.equal(repository.saved.length, 1);
    assert.equal(repository.saved[0].activeSubscriptionsCount(), 0);
    assert.equal(repository.saved[0].totalActiveMrrCents(), 0);
  });

  it("do nothing when account summary does not exist", async () => {
    const repository = new MockAccountSubscriptionSummaryRepository();
    repository.shouldSearchAndReturnNull();

    await new AccountSubscriptionCancellationRecorder(repository).record(
      UuidMother.create(),
      UuidMother.create(),
      UuidMother.create(),
    );

    repository.assertNothingSaved();
  });
});

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { AccountSubscriptionActivationRecorder } from "../../../../../../src/contexts/reporting/account-summaries/application/record-activation/AccountSubscriptionActivationRecorder.js";
import { AccountSubscriptionSummaryMother } from "../../domain/AccountSubscriptionSummaryMother.js";
import { MockAccountSubscriptionSummaryRepository } from "../../domain/MockAccountSubscriptionSummaryRepository.js";
import { UuidMother } from "../../../../shared/domain/UuidMother.js";

describe("AccountSubscriptionActivationRecorder should", () => {
  it("create or update an account summary on activation", async () => {
    const repository = new MockAccountSubscriptionSummaryRepository();
    repository.shouldSearchAndReturnNull();

    const eventId = UuidMother.create();
    const accountId = UuidMother.create();
    const subscriptionId = UuidMother.create();
    const planId = UuidMother.create();

    await new AccountSubscriptionActivationRecorder(repository).record(
      eventId,
      accountId,
      subscriptionId,
      planId,
      "Pro Monthly",
      2900,
      "EUR",
    );

    const expected = AccountSubscriptionSummaryMother.withActiveSubscription({
      eventId,
      accountId,
      subscriptionId,
      planId,
      planName: "Pro Monthly",
      priceCents: 2900,
      currency: "EUR",
    });
    repository.assertSaved(expected);
  });

  it("ignore duplicate activation events with the same eventId", async () => {
    const repository = new MockAccountSubscriptionSummaryRepository();
    const eventId = UuidMother.create();
    const existing = AccountSubscriptionSummaryMother.withActiveSubscription({ eventId });
    repository.shouldSearch(existing);

    await new AccountSubscriptionActivationRecorder(repository).record(
      eventId,
      existing.accountId.value,
      UuidMother.create(),
      UuidMother.create(),
      "Pro Monthly",
      2900,
      "EUR",
    );

    repository.assertNothingSaved();
  });
});

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { AccountSummaryFinder } from "../../../../../../src/contexts/reporting/account-summaries/application/find/AccountSummaryFinder.js";
import { AccountSummaryDoesNotExistError } from "../../../../../../src/contexts/reporting/account-summaries/domain/AccountSummaryDoesNotExistError.js";
import { AccountSubscriptionSummaryMother } from "../../domain/AccountSubscriptionSummaryMother.js";
import { MockAccountSubscriptionSummaryRepository } from "../../domain/MockAccountSubscriptionSummaryRepository.js";
import { UuidMother } from "../../../../shared/domain/UuidMother.js";

describe("AccountSummaryFinder should", () => {
  it("return active subscriptions count and total MRR for an account", async () => {
    const repository = new MockAccountSubscriptionSummaryRepository();
    const summary = AccountSubscriptionSummaryMother.withActiveSubscription({ priceCents: 4900, currency: "EUR" });
    repository.shouldSearch(summary);

    const found = await new AccountSummaryFinder(repository).find(summary.accountId.value);

    assert.deepEqual(found, {
      accountId: summary.accountId.value,
      activeSubscriptions: 1,
      totalActiveMrrCents: 4900,
      currency: "EUR",
    });
  });

  it("throw AccountSummaryDoesNotExistError when missing", async () => {
    const repository = new MockAccountSubscriptionSummaryRepository();
    repository.shouldSearchAndReturnNull();

    await assert.rejects(
      new AccountSummaryFinder(repository).find(UuidMother.create()),
      AccountSummaryDoesNotExistError,
    );
  });
});

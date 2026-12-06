import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { SubscriptionFinder } from "../../../../../../src/contexts/billing/subscriptions/application/find/SubscriptionFinder.js";
import { SubscriptionDoesNotExistError } from "../../../../../../src/contexts/billing/subscriptions/domain/SubscriptionDoesNotExistError.js";
import { SubscriptionMother } from "../../domain/SubscriptionMother.js";
import { MockSubscriptionRepository } from "../../domain/MockSubscriptionRepository.js";
import { UuidMother } from "../../../../shared/domain/UuidMother.js";

describe("SubscriptionFinder should", () => {
  it("return an existing subscription", async () => {
    const repository = new MockSubscriptionRepository();
    const existing = SubscriptionMother.create();
    repository.shouldSearch(existing);

    const found = await new SubscriptionFinder(repository).find(existing.id.value);

    assert.deepEqual(found, existing.toPrimitives());
  });

  it("throw SubscriptionDoesNotExistError when missing", async () => {
    const repository = new MockSubscriptionRepository();
    repository.shouldSearchAndReturnNull();

    await assert.rejects(
      new SubscriptionFinder(repository).find(UuidMother.create()),
      SubscriptionDoesNotExistError,
    );
  });
});

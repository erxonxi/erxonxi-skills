import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { SubscriptionCanceler } from "../../../../../../src/contexts/billing/subscriptions/application/cancel/SubscriptionCanceler.js";
import { SubscriptionDoesNotExistError } from "../../../../../../src/contexts/billing/subscriptions/domain/SubscriptionDoesNotExistError.js";
import { SubscriptionMother } from "../../domain/SubscriptionMother.js";
import { SubscriptionCanceledDomainEventMother } from "../../domain/SubscriptionCanceledDomainEventMother.js";
import { MockSubscriptionRepository } from "../../domain/MockSubscriptionRepository.js";
import { MockEventBus } from "../../../../shared/domain/MockEventBus.js";
import { UuidMother } from "../../../../shared/domain/UuidMother.js";

describe("SubscriptionCanceler should", () => {
  it("cancel an active subscription, increment version, and publish SubscriptionCanceledDomainEvent", async () => {
    const repository = new MockSubscriptionRepository();
    const eventBus = new MockEventBus();
    const active = SubscriptionMother.create({ version: 1 });
    repository.shouldSearch(active);

    await new SubscriptionCanceler(repository, eventBus).cancel(active.id.value);

    const expected = SubscriptionMother.canceled({ ...active.toPrimitives(), status: "canceled", version: 2 });
    repository.assertSaved(expected);
    eventBus.assertPublished([SubscriptionCanceledDomainEventMother.fromSubscription(active, 2)]);
  });

  it("be idempotent when the subscription is already canceled", async () => {
    const repository = new MockSubscriptionRepository();
    const eventBus = new MockEventBus();
    const canceled = SubscriptionMother.canceled();
    repository.shouldSearch(canceled);

    await new SubscriptionCanceler(repository, eventBus).cancel(canceled.id.value);

    repository.assertNothingSaved();
    eventBus.assertNothingPublished();
  });

  it("throw SubscriptionDoesNotExistError when missing", async () => {
    const repository = new MockSubscriptionRepository();
    const eventBus = new MockEventBus();
    repository.shouldSearchAndReturnNull();

    await assert.rejects(
      new SubscriptionCanceler(repository, eventBus).cancel(UuidMother.create()),
      SubscriptionDoesNotExistError,
    );
  });
});

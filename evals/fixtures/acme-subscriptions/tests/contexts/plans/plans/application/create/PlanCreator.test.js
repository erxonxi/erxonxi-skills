import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PlanCreator } from "../../../../../../src/contexts/plans/plans/application/create/PlanCreator.js";
import { PlanAlreadyExistsError } from "../../../../../../src/contexts/plans/plans/domain/PlanAlreadyExistsError.js";
import { InvalidPlanNameError } from "../../../../../../src/contexts/plans/plans/domain/InvalidPlanNameError.js";
import { InvalidBillingIntervalError } from "../../../../../../src/contexts/plans/plans/domain/InvalidBillingIntervalError.js";
import { InvalidMoneyError } from "../../../../../../src/contexts/shared/domain/InvalidMoneyError.js";
import { PlanMother } from "../../domain/PlanMother.js";
import { PlanCreatedDomainEventMother } from "../../domain/PlanCreatedDomainEventMother.js";
import { MockPlanRepository } from "../../domain/MockPlanRepository.js";
import { MockEventBus } from "../../../../shared/domain/MockEventBus.js";

describe("PlanCreator should", () => {
  it("create a valid plan and publish PlanCreatedDomainEvent", async () => {
    const repository = new MockPlanRepository();
    const eventBus = new MockEventBus();
    const expectedPlan = PlanMother.create();
    const expectedEvent = PlanCreatedDomainEventMother.fromPlan(expectedPlan);
    repository.shouldSearchAndReturnNull();

    const { id, name, billingInterval, priceCents, currency } = expectedPlan.toPrimitives();
    await new PlanCreator(repository, eventBus).create(id, name, billingInterval, priceCents, currency);

    repository.assertSaved(expectedPlan);
    eventBus.assertPublished([expectedEvent]);
  });

  it("be idempotent when the plan already exists with identical content", async () => {
    const repository = new MockPlanRepository();
    const eventBus = new MockEventBus();
    const existing = PlanMother.create();
    repository.shouldSearch(existing);

    const { id, name, billingInterval, priceCents, currency } = existing.toPrimitives();
    await new PlanCreator(repository, eventBus).create(id, name, billingInterval, priceCents, currency);

    repository.assertNothingSaved();
    eventBus.assertNothingPublished();
  });

  it("fail when the plan already exists with different content", async () => {
    const repository = new MockPlanRepository();
    const eventBus = new MockEventBus();
    const existing = PlanMother.create({ name: "Starter" });
    repository.shouldSearch(existing);

    const { id, billingInterval, priceCents, currency } = existing.toPrimitives();
    await assert.rejects(
      new PlanCreator(repository, eventBus).create(id, "Enterprise", billingInterval, priceCents, currency),
      PlanAlreadyExistsError,
    );
    repository.assertNothingSaved();
    eventBus.assertNothingPublished();
  });

  it("reject invalid name, billing interval, or price", async () => {
    const repository = new MockPlanRepository();
    const eventBus = new MockEventBus();
    const { id, name, billingInterval, priceCents, currency } = PlanMother.create().toPrimitives();

    await assert.rejects(
      new PlanCreator(repository, eventBus).create(id, "   ", billingInterval, priceCents, currency),
      InvalidPlanNameError,
    );
    await assert.rejects(
      new PlanCreator(repository, eventBus).create(id, name, "weekly", priceCents, currency),
      InvalidBillingIntervalError,
    );
    await assert.rejects(
      new PlanCreator(repository, eventBus).create(id, name, billingInterval, -100, currency),
      InvalidMoneyError,
    );
  });
});

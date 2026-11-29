import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PlanBundleCreator } from "../../../../../../src/contexts/plans/bundles/application/create/PlanBundleCreator.js";
import { PlanBundleAlreadyExistsError } from "../../../../../../src/contexts/plans/bundles/domain/PlanBundleAlreadyExistsError.js";
import { BundlePlanDoesNotExistError } from "../../../../../../src/contexts/plans/bundles/domain/BundlePlanDoesNotExistError.js";
import { InvalidPlanBundlePlansError } from "../../../../../../src/contexts/plans/bundles/domain/InvalidPlanBundlePlansError.js";
import { BundlePlanMother } from "../../domain/BundlePlanMother.js";
import { PlanBundleMother } from "../../domain/PlanBundleMother.js";
import { PlanBundleCreatedDomainEventMother } from "../../domain/PlanBundleCreatedDomainEventMother.js";
import { MockPlanBundleRepository } from "../../domain/MockPlanBundleRepository.js";
import { MockBundlePlans } from "../../domain/MockBundlePlans.js";
import { MockEventBus } from "../../../../shared/domain/MockEventBus.js";
import { UuidMother } from "../../../../shared/domain/UuidMother.js";

describe("PlanBundleCreator should", () => {
  it("create a valid bundle with at least 2 active plans and publish PlanBundleCreatedDomainEvent", async () => {
    const repository = new MockPlanBundleRepository();
    const bundlePlans = new MockBundlePlans();
    const eventBus = new MockEventBus();
    const first = BundlePlanMother.create({ priceCents: 2000 });
    const second = BundlePlanMother.create({ priceCents: 1500 });
    bundlePlans.shouldSearch(first);
    bundlePlans.shouldSearch(second);
    repository.shouldSearchAndReturnNull();

    const expected = PlanBundleMother.create({
      bundlePriceCents: 3000,
      plans: [first.toPrimitives(), second.toPrimitives()],
    });
    const { id, name, bundlePriceCents, currency, plans } = expected.toPrimitives();
    await new PlanBundleCreator(repository, bundlePlans, eventBus).create(
      id,
      name,
      bundlePriceCents,
      currency,
      plans.map((p) => p.planId),
    );

    repository.assertSaved(expected);
    eventBus.assertPublished([PlanBundleCreatedDomainEventMother.fromBundle(expected)]);
  });

  it("be idempotent when the bundle already exists with identical content", async () => {
    const repository = new MockPlanBundleRepository();
    const bundlePlans = new MockBundlePlans();
    const eventBus = new MockEventBus();
    const first = BundlePlanMother.create();
    const second = BundlePlanMother.create();
    bundlePlans.shouldSearch(first);
    bundlePlans.shouldSearch(second);

    const existing = PlanBundleMother.create({ plans: [first.toPrimitives(), second.toPrimitives()] });
    repository.shouldSearch(existing);

    const { id, name, bundlePriceCents, currency, plans } = existing.toPrimitives();
    await new PlanBundleCreator(repository, bundlePlans, eventBus).create(
      id,
      name,
      bundlePriceCents,
      currency,
      plans.map((p) => p.planId),
    );

    repository.assertNothingSaved();
    eventBus.assertNothingPublished();
  });

  it("fail when the bundle already exists with different content", async () => {
    const repository = new MockPlanBundleRepository();
    const bundlePlans = new MockBundlePlans();
    const eventBus = new MockEventBus();
    const first = BundlePlanMother.create();
    const second = BundlePlanMother.create();
    bundlePlans.shouldSearch(first);
    bundlePlans.shouldSearch(second);

    const existing = PlanBundleMother.create({ name: "Bundle A", plans: [first.toPrimitives(), second.toPrimitives()] });
    repository.shouldSearch(existing);

    const { id, bundlePriceCents, currency, plans } = existing.toPrimitives();
    await assert.rejects(
      new PlanBundleCreator(repository, bundlePlans, eventBus).create(
        id,
        "Bundle B",
        bundlePriceCents,
        currency,
        plans.map((p) => p.planId),
      ),
      PlanBundleAlreadyExistsError,
    );
  });

  it("reject fewer than 2 plans, duplicate plans, archived plans, or missing plans", async () => {
    const repository = new MockPlanBundleRepository();
    const bundlePlans = new MockBundlePlans();
    const eventBus = new MockEventBus();
    const active = BundlePlanMother.create();
    const archived = BundlePlanMother.archived();
    bundlePlans.shouldSearch(active);
    bundlePlans.shouldSearch(archived);
    const missingId = UuidMother.create();
    bundlePlans.shouldSearchAndReturnNull(missingId);

    const creator = new PlanBundleCreator(repository, bundlePlans, eventBus);

    await assert.rejects(
      creator.create(UuidMother.create(), "Single", 1000, "EUR", [active.planId.value]),
      InvalidPlanBundlePlansError,
    );
    await assert.rejects(
      creator.create(UuidMother.create(), "Dup", 1000, "EUR", [active.planId.value, active.planId.value]),
      InvalidPlanBundlePlansError,
    );
    await assert.rejects(
      creator.create(UuidMother.create(), "Archived", 1000, "EUR", [active.planId.value, archived.planId.value]),
      InvalidPlanBundlePlansError,
    );
    await assert.rejects(
      creator.create(UuidMother.create(), "Missing", 1000, "EUR", [active.planId.value, missingId]),
      BundlePlanDoesNotExistError,
    );
  });
});

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PlanRepricer } from "../../../../../../src/contexts/plans/plans/application/reprice/PlanRepricer.js";
import { PlanDoesNotExistError } from "../../../../../../src/contexts/plans/plans/domain/PlanDoesNotExistError.js";
import { PlanArchivedError } from "../../../../../../src/contexts/plans/plans/domain/PlanArchivedError.js";
import { CurrencyMismatchError } from "../../../../../../src/contexts/shared/domain/CurrencyMismatchError.js";
import { PlanMother } from "../../domain/PlanMother.js";
import { PlanRepricedDomainEventMother } from "../../domain/PlanRepricedDomainEventMother.js";
import { MockPlanRepository } from "../../domain/MockPlanRepository.js";
import { MockEventBus } from "../../../../shared/domain/MockEventBus.js";
import { UuidMother } from "../../../../shared/domain/UuidMother.js";

describe("PlanRepricer should", () => {
  it("reprice an active plan and emit PlanRepricedDomainEvent", async () => {
    const repository = new MockPlanRepository();
    const eventBus = new MockEventBus();
    const existing = PlanMother.create({ priceCents: 2900, currency: "EUR" });
    repository.shouldSearch(existing);

    await new PlanRepricer(repository, eventBus).reprice(existing.id.value, 3900, "EUR");

    const expected = PlanMother.create({ ...existing.toPrimitives(), priceCents: 3900 });
    repository.assertSaved(expected);
    eventBus.assertPublished([
      PlanRepricedDomainEventMother.create({
        aggregateId: existing.id.value,
        previousPriceCents: 2900,
        newPriceCents: 3900,
        currency: "EUR",
      }),
    ]);
  });

  it("do nothing when repricing to the same price", async () => {
    const repository = new MockPlanRepository();
    const eventBus = new MockEventBus();
    const existing = PlanMother.create({ priceCents: 2900, currency: "EUR" });
    repository.shouldSearch(existing);

    await new PlanRepricer(repository, eventBus).reprice(existing.id.value, 2900, "EUR");

    repository.assertNothingSaved();
    eventBus.assertNothingPublished();
  });

  it("reject repricing an archived plan or changing currency", async () => {
    const repository = new MockPlanRepository();
    const eventBus = new MockEventBus();
    const archived = PlanMother.archived({ priceCents: 2900, currency: "EUR" });
    repository.shouldSearch(archived);

    await assert.rejects(
      new PlanRepricer(repository, eventBus).reprice(archived.id.value, 3900, "EUR"),
      PlanArchivedError,
    );

    const active = PlanMother.create({ priceCents: 2900, currency: "EUR" });
    repository.shouldSearch(active);
    await assert.rejects(
      new PlanRepricer(repository, eventBus).reprice(active.id.value, 3900, "USD"),
      CurrencyMismatchError,
    );
  });

  it("throw PlanDoesNotExistError when plan is missing", async () => {
    const repository = new MockPlanRepository();
    const eventBus = new MockEventBus();
    repository.shouldSearchAndReturnNull();

    await assert.rejects(
      new PlanRepricer(repository, eventBus).reprice(UuidMother.create(), 3900, "EUR"),
      PlanDoesNotExistError,
    );
  });
});

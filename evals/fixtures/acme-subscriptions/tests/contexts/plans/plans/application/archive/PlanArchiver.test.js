import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PlanArchiver } from "../../../../../../src/contexts/plans/plans/application/archive/PlanArchiver.js";
import { PlanDoesNotExistError } from "../../../../../../src/contexts/plans/plans/domain/PlanDoesNotExistError.js";
import { PlanMother } from "../../domain/PlanMother.js";
import { PlanArchivedDomainEventMother } from "../../domain/PlanArchivedDomainEventMother.js";
import { MockPlanRepository } from "../../domain/MockPlanRepository.js";
import { MockEventBus } from "../../../../shared/domain/MockEventBus.js";
import { UuidMother } from "../../../../shared/domain/UuidMother.js";

describe("PlanArchiver should", () => {
  it("archive an active plan and emit PlanArchivedDomainEvent", async () => {
    const repository = new MockPlanRepository();
    const eventBus = new MockEventBus();
    const active = PlanMother.create();
    repository.shouldSearch(active);

    await new PlanArchiver(repository, eventBus).archive(active.id.value);

    const expected = PlanMother.archived(active.toPrimitives());
    repository.assertSaved(expected);
    eventBus.assertPublished([PlanArchivedDomainEventMother.fromPlan(active)]);
  });

  it("be idempotent when the plan is already archived", async () => {
    const repository = new MockPlanRepository();
    const eventBus = new MockEventBus();
    const archived = PlanMother.archived();
    repository.shouldSearch(archived);

    await new PlanArchiver(repository, eventBus).archive(archived.id.value);

    repository.assertNothingSaved();
    eventBus.assertNothingPublished();
  });

  it("throw PlanDoesNotExistError when missing", async () => {
    const repository = new MockPlanRepository();
    const eventBus = new MockEventBus();
    repository.shouldSearchAndReturnNull();

    await assert.rejects(new PlanArchiver(repository, eventBus).archive(UuidMother.create()), PlanDoesNotExistError);
  });
});

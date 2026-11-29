import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PlanFinder } from "../../../../../../src/contexts/plans/plans/application/find/PlanFinder.js";
import { PlanDoesNotExistError } from "../../../../../../src/contexts/plans/plans/domain/PlanDoesNotExistError.js";
import { PlanMother } from "../../domain/PlanMother.js";
import { MockPlanRepository } from "../../domain/MockPlanRepository.js";
import { UuidMother } from "../../../../shared/domain/UuidMother.js";

describe("PlanFinder should", () => {
  it("return an existing plan", async () => {
    const repository = new MockPlanRepository();
    const existing = PlanMother.create();
    repository.shouldSearch(existing);

    const result = await new PlanFinder(repository).find(existing.id.value);

    assert.deepEqual(result, existing.toPrimitives());
  });

  it("throw PlanDoesNotExistError when missing", async () => {
    const repository = new MockPlanRepository();
    repository.shouldSearchAndReturnNull();

    await assert.rejects(new PlanFinder(repository).find(UuidMother.create()), PlanDoesNotExistError);
  });
});

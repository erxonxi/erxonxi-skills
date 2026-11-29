import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { InMemoryPlanRepository } from "../../../../../src/contexts/plans/plans/infrastructure/InMemoryPlanRepository.js";
import { PlanMother } from "../domain/PlanMother.js";

describe("InMemoryPlanRepository should", () => {
  it("save, search, and list plans", async () => {
    const repository = new InMemoryPlanRepository();
    const first = PlanMother.create();
    const second = PlanMother.archived();

    assert.equal(await repository.search(first.id), null);

    await repository.save(first);
    await repository.save(second);

    assert.deepEqual((await repository.search(first.id)).toPrimitives(), first.toPrimitives());
    assert.deepEqual(
      (await repository.searchAll()).map((plan) => plan.toPrimitives()),
      [first.toPrimitives(), second.toPrimitives()],
    );
  });
});

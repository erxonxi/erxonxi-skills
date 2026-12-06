import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PlansSearcher } from "../../../../../../src/contexts/plans/plans/application/search/PlansSearcher.js";
import { InvalidPlanStatusError } from "../../../../../../src/contexts/plans/plans/domain/InvalidPlanStatusError.js";
import { PlanMother } from "../../domain/PlanMother.js";
import { MockPlanRepository } from "../../domain/MockPlanRepository.js";

describe("PlansSearcher should", () => {
  it("return all plans when status is null and filter when status is specified", async () => {
    const repository = new MockPlanRepository();
    const active = PlanMother.create({ name: "Starter" });
    const archived = PlanMother.archived({ name: "Legacy" });
    repository.shouldSearchAll([active, archived]);

    const searcher = new PlansSearcher(repository);
    const all = await searcher.search(null);
    const onlyActive = await searcher.search("active");
    const onlyArchived = await searcher.search("archived");

    assert.deepEqual(all, [active.toPrimitives(), archived.toPrimitives()]);
    assert.deepEqual(onlyActive, [active.toPrimitives()]);
    assert.deepEqual(onlyArchived, [archived.toPrimitives()]);
  });

  it("reject an invalid status filter", async () => {
    const repository = new MockPlanRepository();

    await assert.rejects(new PlansSearcher(repository).search("pending"), InvalidPlanStatusError);
  });
});

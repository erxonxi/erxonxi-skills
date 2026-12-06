import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { InMemoryPlanBundleRepository } from "../../../../../src/contexts/plans/bundles/infrastructure/InMemoryPlanBundleRepository.js";
import { PlanBundleMother } from "../domain/PlanBundleMother.js";

describe("InMemoryPlanBundleRepository should", () => {
  it("save and rehydrate active and historical bundles with archived plans", async () => {
    const repository = new InMemoryPlanBundleRepository();
    const historicalBundle = PlanBundleMother.withArchivedPlan();

    assert.equal(await repository.search(historicalBundle.id), null);

    await repository.save(historicalBundle);

    const loaded = await repository.search(historicalBundle.id);
    assert.deepEqual(loaded.toPrimitives(), historicalBundle.toPrimitives());
    assert.equal(loaded.isDisplayable(), false);
  });
});

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PlanBundleFinder } from "../../../../../../src/contexts/plans/bundles/application/find/PlanBundleFinder.js";
import { PlanBundleDoesNotExistError } from "../../../../../../src/contexts/plans/bundles/domain/PlanBundleDoesNotExistError.js";
import { PlanBundleMother } from "../../domain/PlanBundleMother.js";
import { MockPlanBundleRepository } from "../../domain/MockPlanBundleRepository.js";
import { UuidMother } from "../../../../shared/domain/UuidMother.js";

describe("PlanBundleFinder should", () => {
  it("return the bundle with displayable status and allocated plan prices", async () => {
    const repository = new MockPlanBundleRepository();
    const bundle = PlanBundleMother.create({ bundlePriceCents: 2500 });
    repository.shouldSearch(bundle);

    const found = await new PlanBundleFinder(repository).find(bundle.id.value);

    assert.equal(found.id, bundle.id.value);
    assert.equal(found.displayable, true);
    assert.equal(
      found.allocatedPlanPrices.reduce((sum, entry) => sum + entry.priceCents, 0),
      2500,
    );
  });

  it("throw PlanBundleDoesNotExistError when missing", async () => {
    const repository = new MockPlanBundleRepository();
    repository.shouldSearchAndReturnNull();

    await assert.rejects(new PlanBundleFinder(repository).find(UuidMother.create()), PlanBundleDoesNotExistError);
  });
});

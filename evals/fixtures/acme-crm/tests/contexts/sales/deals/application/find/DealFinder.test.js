import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DealFinder } from "../../../../../../src/contexts/sales/deals/application/find/DealFinder.js";
import { DealDoesNotExistError } from "../../../../../../src/contexts/sales/deals/domain/DealDoesNotExistError.js";
import { DealMother } from "../../domain/DealMother.js";
import { MockDealRepository } from "../../domain/MockDealRepository.js";
import { UuidMother } from "../../../../shared/domain/UuidMother.js";

describe("DealFinder should", () => {
  it("find an existing deal", async () => {
    const repository = new MockDealRepository();
    const deal = DealMother.create();
    repository.shouldSearch(deal);

    const found = await new DealFinder(repository).find(deal.id.value);

    assert.deepEqual(found, deal.toPrimitives());
  });

  it("fail when the deal does not exist", async () => {
    const repository = new MockDealRepository();
    repository.shouldSearchAndReturnNull();

    await assert.rejects(new DealFinder(repository).find(UuidMother.create()), DealDoesNotExistError);
  });
});

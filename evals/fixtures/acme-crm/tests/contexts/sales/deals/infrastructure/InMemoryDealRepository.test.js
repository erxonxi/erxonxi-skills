import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { InMemoryDealRepository } from "../../../../../src/contexts/sales/deals/infrastructure/InMemoryDealRepository.js";
import { SalesCompanyId } from "../../../../../src/contexts/sales/shared/domain/SalesCompanyId.js";
import { DealMother } from "../domain/DealMother.js";

describe("InMemoryDealRepository should", () => {
  it("return null searching a deal that was never saved", async () => {
    assert.equal(await new InMemoryDealRepository().search(DealMother.create().id), null);
  });

  it("return a saved deal", async () => {
    const repository = new InMemoryDealRepository();
    const deal = DealMother.create();
    await repository.save(deal);

    assert.deepEqual((await repository.search(deal.id)).toPrimitives(), deal.toPrimitives());
  });

  it("return only the deals of the requested company", async () => {
    const repository = new InMemoryDealRepository();
    const mine = DealMother.create();
    await repository.save(mine);
    await repository.save(DealMother.create());

    const found = await repository.searchByCompany(new SalesCompanyId(mine.companyId.value));

    assert.deepEqual(found.map((deal) => deal.toPrimitives()), [mine.toPrimitives()]);
  });
});

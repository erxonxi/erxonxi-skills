import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { InMemoryActivityRepository } from "../../../../../src/contexts/activities/activities/infrastructure/InMemoryActivityRepository.js";
import { ActivityDealId } from "../../../../../src/contexts/activities/shared/domain/ActivityDealId.js";
import { ActivityMother } from "../domain/ActivityMother.js";

describe("InMemoryActivityRepository should", () => {
  it("return null searching an activity that was never saved", async () => {
    assert.equal(await new InMemoryActivityRepository().search(ActivityMother.create().id), null);
  });

  it("return a saved activity", async () => {
    const repository = new InMemoryActivityRepository();
    const activity = ActivityMother.create();
    await repository.save(activity);

    assert.deepEqual((await repository.search(activity.id)).toPrimitives(), activity.toPrimitives());
  });

  it("return only the activities of the requested deal", async () => {
    const repository = new InMemoryActivityRepository();
    const mine = ActivityMother.create();
    await repository.save(mine);
    await repository.save(ActivityMother.create());

    const found = await repository.searchByDeal(new ActivityDealId(mine.dealId.value));

    assert.deepEqual(found.map((activity) => activity.toPrimitives()), [mine.toPrimitives()]);
  });
});

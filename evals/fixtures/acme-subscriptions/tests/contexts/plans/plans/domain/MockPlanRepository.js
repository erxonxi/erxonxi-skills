import assert from "node:assert/strict";

export class MockPlanRepository {
  constructor() {
    this.searchResult = null;
    this.searchAllResult = [];
    this.saved = [];
  }

  shouldSearch(plan) {
    this.searchResult = plan;
  }

  shouldSearchAndReturnNull() {
    this.searchResult = null;
  }

  shouldSearchAll(plans) {
    this.searchAllResult = plans;
  }

  async search(_id) {
    return this.searchResult;
  }

  async searchAll() {
    return this.searchAllResult;
  }

  async insertIfAbsent(plan) {
    if (this.searchResult === null) this.saved.push(plan);
    return this.searchResult;
  }

  async save(plan) {
    this.saved.push(plan);
  }

  assertSaved(expectedPlan) {
    assert.deepEqual(
      this.saved.map((plan) => plan.toPrimitives()),
      [expectedPlan.toPrimitives()],
    );
  }

  assertNothingSaved() {
    assert.deepEqual(this.saved, []);
  }
}

import assert from "node:assert/strict";

export class MockPlanBundleRepository {
  constructor() {
    this.searchResult = null;
    this.searchAllResult = [];
    this.saved = [];
  }

  shouldSearch(bundle) {
    this.searchResult = bundle;
  }

  shouldSearchAndReturnNull() {
    this.searchResult = null;
  }

  shouldSearchAll(bundles) {
    this.searchAllResult = bundles;
  }

  async search(_id) {
    return this.searchResult;
  }

  async searchAll() {
    return this.searchAllResult;
  }

  async update(id, change) {
    const bundle = this.searchAllResult.find((current) => current.id.equals(id));
    if (change(bundle)) await this.save(bundle);
  }

  async insertIfAbsent(bundle) {
    if (this.searchResult === null) this.saved.push(bundle);
    return this.searchResult;
  }

  async save(bundle) {
    this.saved.push(bundle);
  }

  assertSaved(expectedBundle) {
    assert.deepEqual(
      this.saved.map((bundle) => bundle.toPrimitives()),
      [expectedBundle.toPrimitives()],
    );
  }

  assertNothingSaved() {
    assert.deepEqual(this.saved, []);
  }
}

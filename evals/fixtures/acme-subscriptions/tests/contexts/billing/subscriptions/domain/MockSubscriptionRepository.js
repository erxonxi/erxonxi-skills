import assert from "node:assert/strict";

export class MockSubscriptionRepository {
  constructor() {
    this.searchResult = null;
    this.saved = [];
  }

  shouldSearch(subscription) {
    this.searchResult = subscription;
  }

  shouldSearchAndReturnNull() {
    this.searchResult = null;
  }

  async search(_id) {
    return this.searchResult;
  }

  async save(subscription, beforeCommit) {
    if (beforeCommit) await beforeCommit();
    this.saved.push(subscription);
  }

  assertSaved(expectedSubscription) {
    assert.deepEqual(
      this.saved.map((subscription) => subscription.toPrimitives()),
      [expectedSubscription.toPrimitives()],
    );
  }

  assertNothingSaved() {
    assert.deepEqual(this.saved, []);
  }
}

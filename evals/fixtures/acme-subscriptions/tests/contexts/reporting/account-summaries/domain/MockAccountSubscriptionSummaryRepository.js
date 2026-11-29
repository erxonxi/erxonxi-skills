import { AccountSubscriptionSummary } from "../../../../../src/contexts/reporting/account-summaries/domain/AccountSubscriptionSummary.js";
import assert from "node:assert/strict";

export class MockAccountSubscriptionSummaryRepository {
  constructor() {
    this.searchResult = null;
    this.saved = [];
  }

  shouldSearch(summary) {
    this.searchResult = summary;
  }

  shouldSearchAndReturnNull() {
    this.searchResult = null;
  }

  async search(_accountId) {
    return this.searchResult;
  }

  async update(accountId, change) {
    const summary = this.searchResult ?? AccountSubscriptionSummary.empty(accountId.value);
    if (change(summary)) await this.save(summary);
  }

  async save(summary) {
    this.saved.push(summary);
  }

  assertSaved(expectedSummary) {
    assert.deepEqual(
      this.saved.map((summary) => summary.toPrimitives()),
      [expectedSummary.toPrimitives()],
    );
  }

  assertNothingSaved() {
    assert.deepEqual(this.saved, []);
  }
}

import assert from "node:assert/strict";

export class MockOrderCarts {
  constructor() {
    this.searchResult = null;
    this.emptied = [];
  }

  shouldSearch(cart) {
    this.searchResult = cart;
  }

  shouldSearchAndReturnNull() {
    this.searchResult = null;
  }

  async search(_id) {
    return this.searchResult;
  }

  async empty(id) {
    this.emptied.push(id.value);
  }

  assertEmptied(cartId) {
    assert.deepEqual(this.emptied, [cartId]);
  }

  assertNothingEmptied() {
    assert.deepEqual(this.emptied, []);
  }
}

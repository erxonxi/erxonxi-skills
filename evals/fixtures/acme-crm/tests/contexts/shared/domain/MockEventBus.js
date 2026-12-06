import assert from "node:assert/strict";

function comparablePayload(event) {
  const { eventId: _eventId, occurredOn: _occurredOn, ...payload } = event.toPrimitives();
  return payload;
}

export class MockEventBus {
  constructor() {
    this.published = [];
  }

  async publish(events) {
    this.published.push(...events);
  }

  assertPublished(expectedEvents) {
    assert.deepEqual(this.published.map(comparablePayload), expectedEvents.map(comparablePayload));
  }

  assertNothingPublished() {
    assert.deepEqual(this.published, []);
  }
}

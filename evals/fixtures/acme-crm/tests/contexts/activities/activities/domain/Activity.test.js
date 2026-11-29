import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Activity } from "../../../../../src/contexts/activities/activities/domain/Activity.js";
import { InvalidActivityLoggedAtError } from "../../../../../src/contexts/activities/activities/domain/InvalidActivityLoggedAtError.js";
import { ActivityMother } from "./ActivityMother.js";

describe("Activity should", () => {
  it("reject rehydrating an activity with an invalid loggedAt timestamp", () => {
    const primitives = ActivityMother.create().toPrimitives();

    assert.throws(() => Activity.fromPrimitives({ ...primitives, loggedAt: "not-a-date" }), InvalidActivityLoggedAtError);
    assert.throws(() => Activity.fromPrimitives({ ...primitives, loggedAt: null }), InvalidActivityLoggedAtError);
  });
});

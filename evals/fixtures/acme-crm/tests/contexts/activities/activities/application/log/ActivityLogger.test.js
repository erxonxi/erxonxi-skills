import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ActivityLogger } from "../../../../../../src/contexts/activities/activities/application/log/ActivityLogger.js";
import { ActivityAlreadyLoggedError } from "../../../../../../src/contexts/activities/activities/domain/ActivityAlreadyLoggedError.js";
import { ActivityDealDoesNotExistError } from "../../../../../../src/contexts/activities/activities/domain/ActivityDealDoesNotExistError.js";
import { InvalidActivityKindError } from "../../../../../../src/contexts/activities/activities/domain/ActivityKind.js";
import { InvalidActivitySummaryError } from "../../../../../../src/contexts/activities/activities/domain/InvalidActivitySummaryError.js";
import { InvalidActivityLoggedAtError } from "../../../../../../src/contexts/activities/activities/domain/InvalidActivityLoggedAtError.js";
import { ActivityMother } from "../../domain/ActivityMother.js";
import { ActivityLoggedDomainEventMother } from "../../domain/ActivityLoggedDomainEventMother.js";
import { MockActivityRepository } from "../../domain/MockActivityRepository.js";
import { MockActivityDeals } from "../../../shared/domain/MockActivityDeals.js";
import { MockClock } from "../../../../shared/domain/MockClock.js";
import { MockEventBus } from "../../../../shared/domain/MockEventBus.js";

function scenario() {
  const repository = new MockActivityRepository();
  const deals = new MockActivityDeals();
  const clock = new MockClock();
  const eventBus = new MockEventBus();
  const loggedAt = new Date("2026-11-20T10:00:00Z");
  clock.shouldReturn(loggedAt);
  repository.shouldSearchAndReturnNull();
  return { repository, deals, clock, eventBus, loggedAt, logger: new ActivityLogger(repository, deals, clock, eventBus) };
}

describe("ActivityLogger should", () => {
  it("log an activity against an existing deal and publish the event", async () => {
    const { repository, deals, eventBus, loggedAt, logger } = scenario();
    const expected = ActivityMother.create({ kind: "meeting", loggedAt: loggedAt.toISOString() });
    deals.shouldFind(expected.dealId.value);

    await logger.log(expected.id.value, expected.dealId.value, "meeting", expected.summary.value);

    repository.assertSaved(expected);
    eventBus.assertPublished([ActivityLoggedDomainEventMother.fromActivity(expected)]);
  });

  it("be idempotent when logging the same activity again even at a later time", async () => {
    const { repository, deals, clock, eventBus, loggedAt, logger } = scenario();
    const existing = ActivityMother.create({ kind: "meeting", loggedAt: loggedAt.toISOString() });
    deals.shouldFind(existing.dealId.value);
    repository.shouldSearch(existing);
    clock.shouldReturn(new Date("2026-11-21T10:00:00Z"));

    await logger.log(existing.id.value, existing.dealId.value, existing.kind.value, existing.summary.value);

    repository.assertNothingSaved();
    eventBus.assertNothingPublished();
  });

  it("fail when logging an existing activity id with different content", async () => {
    const { repository, deals, eventBus, loggedAt, logger } = scenario();
    const existing = ActivityMother.create({ kind: "meeting", loggedAt: loggedAt.toISOString() });
    deals.shouldFind(existing.dealId.value);
    repository.shouldSearch(existing);

    await assert.rejects(
      logger.log(existing.id.value, existing.dealId.value, existing.kind.value, "Different summary"),
      ActivityAlreadyLoggedError,
    );
    repository.assertNothingSaved();
    eventBus.assertNothingPublished();
  });

  it("fail when the deal does not exist", async () => {
    const { logger } = scenario();
    const activity = ActivityMother.create();

    await assert.rejects(logger.log(activity.id.value, activity.dealId.value, "call", "hi"), ActivityDealDoesNotExistError);
  });

  it("fail with an unknown kind", async () => {
    const { deals, logger } = scenario();
    const activity = ActivityMother.create();
    deals.shouldFind(activity.dealId.value);

    await assert.rejects(logger.log(activity.id.value, activity.dealId.value, "fax", "hi"), InvalidActivityKindError);
  });

  it("fail with an empty summary", async () => {
    const { deals, repository, eventBus, logger } = scenario();
    const activity = ActivityMother.create();
    deals.shouldFind(activity.dealId.value);

    await assert.rejects(logger.log(activity.id.value, activity.dealId.value, "call", "   "), InvalidActivitySummaryError);
    repository.assertNothingSaved();
    eventBus.assertNothingPublished();
  });

  it("fail with an invalid loggedAt timestamp", async () => {
    const { deals, clock, repository, eventBus, logger } = scenario();
    const activity = ActivityMother.create();
    deals.shouldFind(activity.dealId.value);
    clock.shouldReturn(new Date("not-a-date"));

    await assert.rejects(
      logger.log(activity.id.value, activity.dealId.value, "call", "Intro call"),
      InvalidActivityLoggedAtError,
    );
    repository.assertNothingSaved();
    eventBus.assertNothingPublished();
  });
});

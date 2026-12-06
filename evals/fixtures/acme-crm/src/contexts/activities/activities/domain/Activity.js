import { AggregateRoot } from "../../../shared/domain/AggregateRoot.js";
import { ActivityDealId } from "../../shared/domain/ActivityDealId.js";
import { ActivityId } from "./ActivityId.js";
import { ActivityKind } from "./ActivityKind.js";
import { ActivitySummary } from "./ActivitySummary.js";
import { InvalidActivityLoggedAtError } from "./InvalidActivityLoggedAtError.js";
import { ActivityLoggedDomainEvent } from "./ActivityLoggedDomainEvent.js";

export class Activity extends AggregateRoot {
  constructor(id, dealId, kind, summary, loggedAt) {
    super();
    this.id = id;
    this.dealId = dealId;
    this.kind = kind;
    this.summary = summary;
    this.loggedAt = loggedAt;
  }

  static log(id, dealId, kind, summary, loggedAt) {
    if (!(loggedAt instanceof Date) || Number.isNaN(loggedAt.getTime())) {
      throw new InvalidActivityLoggedAtError(loggedAt);
    }
    const activity = Activity.fromPrimitives({ id, dealId, kind, summary, loggedAt: loggedAt.toISOString() });
    activity.record(
      new ActivityLoggedDomainEvent(
        id,
        dealId,
        kind,
        activity.summary.value,
        activity.loggedAt.toISOString(),
      ),
    );
    return activity;
  }

  static fromPrimitives({ id, dealId, kind, summary, loggedAt }) {
    const parsedDate = loggedAt instanceof Date ? loggedAt : new Date(loggedAt);
    if ((typeof loggedAt !== "string" && !(loggedAt instanceof Date)) || Number.isNaN(parsedDate.getTime())) {
      throw new InvalidActivityLoggedAtError(loggedAt);
    }
    return new Activity(
      new ActivityId(id),
      new ActivityDealId(dealId),
      new ActivityKind(kind),
      new ActivitySummary(summary),
      parsedDate,
    );
  }

  hasSameContent(other) {
    return (
      this.id.value === other.id.value &&
      this.dealId.value === other.dealId.value &&
      this.kind.value === other.kind.value &&
      this.summary.value === other.summary.value
    );
  }

  toPrimitives() {
    return {
      id: this.id.value,
      dealId: this.dealId.value,
      kind: this.kind.value,
      summary: this.summary.value,
      loggedAt: this.loggedAt.toISOString(),
    };
  }
}

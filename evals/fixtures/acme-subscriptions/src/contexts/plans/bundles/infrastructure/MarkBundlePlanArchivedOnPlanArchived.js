export class MarkBundlePlanArchivedOnPlanArchived {
  constructor(reflector) {
    this.reflector = reflector;
  }

  subscribedTo() {
    return ["acme.plans.plan.archived"];
  }

  async on(event) {
    await this.reflector.reflect(event.aggregateId);
  }
}

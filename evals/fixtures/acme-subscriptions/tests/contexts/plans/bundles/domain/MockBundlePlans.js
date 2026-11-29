export class MockBundlePlans {
  constructor() {
    this.plansById = new Map();
  }

  shouldSearch(plan) {
    this.plansById.set(plan.planId.value, plan);
  }

  shouldSearchAndReturnNull(planId) {
    this.plansById.set(planId, null);
  }

  async search(planId) {
    return this.plansById.get(planId.value) ?? null;
  }
}

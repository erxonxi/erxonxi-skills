export class MockContactCompanies {
  constructor() {
    this.existing = new Set();
  }

  shouldFind(companyId) {
    this.existing.add(companyId);
  }

  async exists(companyId) {
    return this.existing.has(companyId.value);
  }
}

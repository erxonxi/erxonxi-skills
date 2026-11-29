import { ContactCompanies } from "../domain/ContactCompanies.js";

/** Adapter of the contacts port: calls the public use case of companies. */
export class InProcessContactCompanies extends ContactCompanies {
  constructor(companyFinder) {
    super();
    this.companyFinder = companyFinder;
  }

  async exists(companyId) {
    try {
      await this.companyFinder.find(companyId.value);
      return true;
    } catch (error) {
      if (error.name === "CompanyDoesNotExistError") return false;
      throw error;
    }
  }
}

import { Company } from "../../domain/Company.js";
import { CompanyAlreadyExistsError } from "../../domain/CompanyAlreadyExistsError.js";

export class CompanyCreator {
  constructor(repository) {
    this.repository = repository;
  }

  async create(id, name) {
    const company = Company.create(id, name);
    const existing = await this.repository.search(company.id);
    if (existing !== null) {
      if (existing.hasSameContent(company)) return;
      throw new CompanyAlreadyExistsError(id);
    }
    await this.repository.save(company);
  }
}

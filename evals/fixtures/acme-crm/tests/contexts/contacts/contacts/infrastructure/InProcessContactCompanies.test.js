import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { InProcessContactCompanies } from "../../../../../src/contexts/contacts/contacts/infrastructure/InProcessContactCompanies.js";
import { ContactCompanyId } from "../../../../../src/contexts/contacts/contacts/domain/ContactCompanyId.js";
import { CompanyFinder } from "../../../../../src/contexts/contacts/companies/application/find/CompanyFinder.js";
import { InMemoryCompanyRepository } from "../../../../../src/contexts/contacts/companies/infrastructure/InMemoryCompanyRepository.js";
import { CompanyMother } from "../../companies/domain/CompanyMother.js";

describe("InProcessContactCompanies should", () => {
  it("tell whether a company exists", async () => {
    const repository = new InMemoryCompanyRepository();
    const company = CompanyMother.create();
    await repository.save(company);
    const adapter = new InProcessContactCompanies(new CompanyFinder(repository));

    assert.equal(await adapter.exists(new ContactCompanyId(company.id.value)), true);
    assert.equal(await adapter.exists(new ContactCompanyId(CompanyMother.create().id.value)), false);
  });
});

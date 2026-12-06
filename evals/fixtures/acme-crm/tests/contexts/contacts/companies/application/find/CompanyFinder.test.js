import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CompanyFinder } from "../../../../../../src/contexts/contacts/companies/application/find/CompanyFinder.js";
import { CompanyDoesNotExistError } from "../../../../../../src/contexts/contacts/companies/domain/CompanyDoesNotExistError.js";
import { CompanyMother } from "../../domain/CompanyMother.js";
import { MockCompanyRepository } from "../../domain/MockCompanyRepository.js";
import { UuidMother } from "../../../../shared/domain/UuidMother.js";

describe("CompanyFinder should", () => {
  it("find an existing company", async () => {
    const repository = new MockCompanyRepository();
    const company = CompanyMother.create();
    repository.shouldSearch(company);

    const found = await new CompanyFinder(repository).find(company.id.value);

    assert.deepEqual(found, company.toPrimitives());
  });

  it("fail when the company does not exist", async () => {
    const repository = new MockCompanyRepository();
    repository.shouldSearchAndReturnNull();

    await assert.rejects(new CompanyFinder(repository).find(UuidMother.create()), CompanyDoesNotExistError);
  });
});

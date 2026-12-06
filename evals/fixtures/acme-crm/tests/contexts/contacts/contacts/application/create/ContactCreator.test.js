import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ContactCreator } from "../../../../../../src/contexts/contacts/contacts/application/create/ContactCreator.js";
import { ContactAlreadyExistsError } from "../../../../../../src/contexts/contacts/contacts/domain/ContactAlreadyExistsError.js";
import { ContactCompanyDoesNotExistError } from "../../../../../../src/contexts/contacts/contacts/domain/ContactCompanyDoesNotExistError.js";
import { InvalidContactEmailError } from "../../../../../../src/contexts/contacts/contacts/domain/ContactEmail.js";
import { ContactMother } from "../../domain/ContactMother.js";
import { MockContactRepository } from "../../domain/MockContactRepository.js";
import { MockContactCompanies } from "../../domain/MockContactCompanies.js";

describe("ContactCreator should", () => {
  it("create a contact of an existing company", async () => {
    const contacts = new MockContactRepository();
    const companies = new MockContactCompanies();
    const expected = ContactMother.create();
    companies.shouldFind(expected.companyId.value);
    contacts.shouldSearchAndReturnNull();

    const { id, companyId, name, email } = expected.toPrimitives();
    await new ContactCreator(contacts, companies).create(id, companyId, name, email);

    contacts.assertSaved(expected);
  });

  it("be idempotent when creating the same contact twice", async () => {
    const contacts = new MockContactRepository();
    const companies = new MockContactCompanies();
    const existing = ContactMother.create();
    companies.shouldFind(existing.companyId.value);
    contacts.shouldSearch(existing);

    const { id, companyId, name, email } = existing.toPrimitives();
    await new ContactCreator(contacts, companies).create(id, companyId, name, email);

    contacts.assertNothingSaved();
  });

  it("fail when creating an existing contact id with different content", async () => {
    const contacts = new MockContactRepository();
    const companies = new MockContactCompanies();
    const existing = ContactMother.create();
    companies.shouldFind(existing.companyId.value);
    contacts.shouldSearch(existing);

    const { id, companyId, email } = existing.toPrimitives();
    await assert.rejects(new ContactCreator(contacts, companies).create(id, companyId, "Other Name", email), ContactAlreadyExistsError);
    contacts.assertNothingSaved();
  });

  it("fail when the company does not exist", async () => {
    const contacts = new MockContactRepository();
    const companies = new MockContactCompanies();
    const { id, companyId, name, email } = ContactMother.create().toPrimitives();

    await assert.rejects(new ContactCreator(contacts, companies).create(id, companyId, name, email), ContactCompanyDoesNotExistError);
  });

  it("fail with an invalid email", async () => {
    const contacts = new MockContactRepository();
    const companies = new MockContactCompanies();
    const { id, companyId, name } = ContactMother.create().toPrimitives();

    await assert.rejects(new ContactCreator(contacts, companies).create(id, companyId, name, "nope"), InvalidContactEmailError);
  });
});

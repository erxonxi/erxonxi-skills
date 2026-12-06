import { Contact } from "../../domain/Contact.js";
import { ContactAlreadyExistsError } from "../../domain/ContactAlreadyExistsError.js";
import { ContactCompanyDoesNotExistError } from "../../domain/ContactCompanyDoesNotExistError.js";

export class ContactCreator {
  constructor(contactRepository, companies) {
    this.contactRepository = contactRepository;
    this.companies = companies;
  }

  async create(id, companyId, name, email) {
    const contact = Contact.create(id, companyId, name, email);
    const existing = await this.contactRepository.search(contact.id);
    if (existing !== null) {
      if (existing.hasSameContent(contact)) return;
      throw new ContactAlreadyExistsError(id);
    }
    if (!(await this.companies.exists(contact.companyId))) throw new ContactCompanyDoesNotExistError(companyId);
    await this.contactRepository.save(contact);
  }
}

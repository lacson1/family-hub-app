import { Page, expect } from '@playwright/test';
import { navigateTo } from '../utils/auth-helpers';
import { confirmDelete, getDialog, getItemButton, submitDialog } from '../utils/ui-helpers';

export class ContactsPage {
    constructor(private page: Page) { }

    get addContactButton() {
        return this.page.locator('main').getByRole('button', { name: 'Add Contact', exact: true });
    }

    get contactNameInput() {
        return getDialog(this.page).getByPlaceholder('John Smith');
    }

    get contactCategorySelect() {
        return getDialog(this.page).getByLabel('Contact category');
    }

    get contactPhoneInput() {
        return getDialog(this.page).getByPlaceholder('(555) 123-4567').first();
    }

    get contactEmailInput() {
        return getDialog(this.page).getByPlaceholder('john@example.com');
    }

    get contactAddressInput() {
        return getDialog(this.page).getByPlaceholder(/123 Main St/);
    }

    // Favorites are listed twice: under favorites and under all contacts
    getContact(name: string) {
        return this.page.locator('main').getByRole('heading', { name, exact: true });
    }

    async goto() {
        await navigateTo(this.page, 'Contacts');
    }

    async addContact(contact: { name: string; category: string; phone?: string; email?: string; address?: string }) {
        await this.addContactButton.click();
        await this.contactNameInput.fill(contact.name);
        await this.contactCategorySelect.selectOption(contact.category);
        if (contact.phone) await this.contactPhoneInput.fill(contact.phone);
        if (contact.email) await this.contactEmailInput.fill(contact.email);
        if (contact.address) await this.contactAddressInput.fill(contact.address);
        await submitDialog(this.page);
    }

    async editContact(oldName: string, newData: { name?: string; phone?: string; email?: string }) {
        await this.getContact(oldName)
            .locator('xpath=ancestor::*[.//button[@aria-label="Delete contact"]][1]')
            .getByRole('button', { name: 'Edit', exact: true }).click();
        if (newData.name) await this.contactNameInput.fill(newData.name);
        if (newData.phone) await this.contactPhoneInput.fill(newData.phone);
        if (newData.email) await this.contactEmailInput.fill(newData.email);
        await submitDialog(this.page);
    }

    async deleteContact(name: string) {
        await getItemButton(this.page, name, 'Delete contact').click();
        await confirmDelete(this.page);
    }

    async markAsFavorite(name: string) {
        await getItemButton(this.page, name, 'Favorite contact').click();
        await expect(this.getContact(name)).toHaveCount(2);
    }

    async expectContactVisible(name: string) {
        await expect(this.getContact(name).first()).toBeVisible();
    }

    async expectContactNotVisible(name: string) {
        await expect(this.getContact(name)).toHaveCount(0);
    }
}

import { Page, expect } from '@playwright/test';
import { navigateTo } from '../utils/auth-helpers';
import { confirmDelete, getDialog, getItemButton, submitDialog } from '../utils/ui-helpers';

export class ShoppingPage {
    constructor(private page: Page) { }

    get addItemButton() {
        return this.page.locator('main').getByRole('button', { name: 'Add Item', exact: true });
    }

    get itemNameInput() {
        return getDialog(this.page).getByLabel('Shopping item name');
    }

    get itemQuantityInput() {
        return getDialog(this.page).getByLabel('Item quantity');
    }

    get itemCategorySelect() {
        return getDialog(this.page).getByLabel('Select item category');
    }

    get itemNotesInput() {
        return getDialog(this.page).getByLabel('Item notes');
    }

    getItem(name: string) {
        return this.page.locator('main').getByText(name, { exact: true });
    }

    getItemCheckbox(name: string) {
        return this.page.locator('main').getByRole('checkbox', { name, exact: true });
    }

    async goto() {
        await navigateTo(this.page, 'Shopping');
    }

    async addItem(item: { name: string; quantity: string; category?: string; notes?: string }) {
        await this.addItemButton.click();
        await this.itemNameInput.fill(item.name);
        await this.itemQuantityInput.fill(item.quantity);
        if (item.category) await this.itemCategorySelect.selectOption(item.category);
        if (item.notes) await this.itemNotesInput.fill(item.notes);
        await submitDialog(this.page);
    }

    async markAsPurchased(name: string) {
        await this.getItemCheckbox(name).click();
        await this.expectItemPurchased(name);
    }

    async editItem(oldName: string, newData: { name?: string; quantity?: string; category?: string }) {
        await getItemButton(this.page, oldName, 'Edit item').click();
        if (newData.name) await this.itemNameInput.fill(newData.name);
        if (newData.quantity) await this.itemQuantityInput.fill(newData.quantity);
        if (newData.category) await this.itemCategorySelect.selectOption(newData.category);
        await submitDialog(this.page);
    }

    async deleteItem(name: string) {
        await getItemButton(this.page, name, 'Delete item').click();
        await confirmDelete(this.page);
    }

    async expectItemVisible(name: string) {
        await expect(this.getItem(name)).toBeVisible();
    }

    async expectItemNotVisible(name: string) {
        await expect(this.getItem(name)).toBeHidden();
    }

    async expectItemPurchased(name: string) {
        await expect(this.getItemCheckbox(name)).toBeChecked();
    }
}

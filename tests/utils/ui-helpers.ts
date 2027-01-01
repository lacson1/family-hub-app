import { randomUUID } from 'node:crypto';
import { expect, type Locator, type Page } from '@playwright/test';
import { navigateTo } from './auth-helpers';

/** The add button, the add form and the page it is on, for each page that has one */
export const ADD_FORMS = [
    { page: 'Tasks', button: 'Add Task' },
    { page: 'Calendar', button: 'Add Event' },
    { page: 'Shopping', button: 'Add Item' },
    { page: 'Meals', button: 'Add Meal' },
    { page: 'Money', button: 'Add Transaction' },
    { page: 'Contacts', button: 'Add Contact' },
    { page: 'Family', button: 'Add Member' },
] as const;

export const daysFromNow = (days: number) =>
    new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

/** The dialog that is open */
export const getDialog = (page: Page) => page.getByRole('dialog');

/** Open a page and its add form. Returns the dialog with the form. */
export async function openAddForm(page: Page, pageName: (typeof ADD_FORMS)[number]['page']): Promise<Locator> {
    await navigateTo(page, pageName);
    const { button } = ADD_FORMS.find(form => form.page === pageName)!;
    await page.getByRole('button', { name: button, exact: true }).click();
    const dialog = getDialog(page);
    await expect(dialog).toBeVisible();
    return dialog;
}

/** Submit the form in the open dialog and wait for it to be accepted */
export async function submitDialog(page: Page) {
    const dialog = getDialog(page);
    await dialog.locator('button[type="submit"]').click();
    await expect(dialog).toBeHidden();
}

/** Confirm the delete dialog and wait for it to close */
export async function confirmDelete(page: Page) {
    const dialog = getDialog(page);
    await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(dialog).toBeHidden();
}

/** The button with this label that belongs to the list item with this text */
export const getItemButton = (page: Page, text: string, label: string) =>
    page.locator('main').getByText(text, { exact: true }).first()
        .locator(`xpath=ancestor::*[.//button[@aria-label="${label}"]][1]`)
        .getByRole('button', { name: label, exact: true });

/** A name that no other test, or earlier run of the same test, uses */
export const unique = (prefix: string) => `${prefix} ${randomUUID().slice(0, 8)}`;

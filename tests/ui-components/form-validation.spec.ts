import { test, expect, type Locator } from '@playwright/test';
import { login } from '../utils/auth-helpers';
import { openAddForm, submitDialog } from '../utils/ui-helpers';
import { ContactsPage } from '../page-objects/ContactsPage';
import { faker } from '@faker-js/faker';

const submit = (dialog: Locator) => dialog.locator('button[type="submit"]').click();

test.describe('Form Validation - UI Components', () => {
    test.beforeEach(async ({ page }) => {
        await login(page);
    });

    test.describe('Required Field Validation', () => {
        // Every message must show at once, and the form must stay open
        const required = [
            { page: 'Contacts', errors: ['Name is required'] },
            { page: 'Tasks', errors: ['Task title is required', 'Due date is required'] },
            { page: 'Shopping', errors: ['Item name is required'] },
            { page: 'Meals', errors: ['Meal name is required'] },
            { page: 'Family', errors: ['Name is required'] },
        ] as const;
        for (const form of required) {
            test(`should show all errors for an empty ${form.page} form`, async ({ page }) => {
                const dialog = await openAddForm(page, form.page);
                await submit(dialog);
                for (const error of form.errors) await expect(dialog.getByText(error)).toBeVisible();
                await expect(dialog).toBeVisible();
            });
        }

        test('should show error for empty event title', async ({ page }) => {
            const dialog = await openAddForm(page, 'Calendar');
            await submit(dialog);
            await expect(dialog).toBeVisible();
            await expect(dialog.locator('input:invalid')).toHaveAttribute('placeholder', 'Event title');
        });

        test('should require date field in task form', async ({ page }) => {
            const dialog = await openAddForm(page, 'Tasks');
            await dialog.getByLabel('Task title').fill('Test Task');
            await submit(dialog);
            await expect(dialog.getByText('Due date is required')).toBeVisible();
            await expect(dialog.getByText('Task title is required')).toBeHidden();
        });

        test('should require date and time in event form', async ({ page }) => {
            const dialog = await openAddForm(page, 'Calendar');
            await dialog.getByPlaceholder('Event title').fill('Test Event');
            await dialog.getByLabel('Event date').clear();
            await dialog.getByLabel('Event start time').clear();
            await submit(dialog);
            await expect(dialog).toBeVisible();
            await expect(dialog.locator('input:invalid')).toHaveCount(2);
        });

        test('should not require a time for an all day event', async ({ page }) => {
            const dialog = await openAddForm(page, 'Calendar');
            await dialog.getByPlaceholder('Event title').fill(`All day ${faker.string.uuid()}`);
            await dialog.getByLabel('Event start time').clear();
            await dialog.getByLabel('All-day event').check();
            await submitDialog(page);
        });
    });

    test.describe('Email Format Validation', () => {
        test('should reject invalid email format', async ({ page }) => {
            const dialog = await openAddForm(page, 'Contacts');
            await dialog.getByPlaceholder('John Smith').fill('Test Person');
            await dialog.getByPlaceholder('john@example.com').fill('invalid-email');
            await submit(dialog);
            await expect(dialog).toBeVisible();
            await expect(dialog.locator('input:invalid')).toHaveValue('invalid-email');
        });

        test('should accept valid email format', async ({ page }) => {
            const contacts = new ContactsPage(page);
            const name = `Valid email ${faker.string.uuid()}`;
            await contacts.goto();
            await contacts.addContact({ name, category: 'Other', email: faker.internet.email() });
            await contacts.expectContactVisible(name);
        });
    });

    test.describe('Error State Styling', () => {
        test('should apply red border to invalid fields', async ({ page }) => {
            const dialog = await openAddForm(page, 'Tasks');
            const title = dialog.getByLabel('Task title');
            await expect(title).not.toHaveClass(/border-red-500/);
            await submit(dialog);
            await expect(title).toHaveClass(/border-red-500/);
        });

        test('should remove error when field is corrected', async ({ page }) => {
            const dialog = await openAddForm(page, 'Contacts');
            await submit(dialog);
            await expect(dialog.getByText('Name is required')).toBeVisible();
            await dialog.getByPlaceholder('John Smith').fill(`Corrected ${faker.string.uuid()}`);
            await submitDialog(page);
        });
    });

    test.describe('Numeric Validation', () => {
        for (const amount of ['-50', '0']) {
            test(`should reject an amount of ${amount} in transaction form`, async ({ page }) => {
                const dialog = await openAddForm(page, 'Money');
                await dialog.getByLabel('Category').selectOption({ index: 1 });
                await dialog.getByPlaceholder('0.00').fill(amount);
                await submit(dialog);
                await expect(dialog).toBeVisible();
            });
        }
    });
});

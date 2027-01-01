import { test, expect } from '@playwright/test';
import { login, navigateTo } from './utils/auth-helpers';
import { ADD_FORMS, getDialog, getItemButton, openAddForm, unique } from './utils/ui-helpers';
import { ShoppingPage } from './page-objects/ShoppingPage';
import { TasksPage } from './page-objects/TasksPage';

test.describe('Button Testing Suite - All Application Buttons', () => {
    test.describe('Authentication Page Buttons', () => {
        test.beforeEach(async ({ page }) => {
            await page.goto('/');
        });

        test('should have working login button', async ({ page }) => {
            await expect(page.getByTestId('signin-button')).toBeEnabled();
        });

        test('should toggle between login and signup forms', async ({ page }) => {
            await page.getByRole('button', { name: /Don't have an account/ }).click();
            await expect(page.getByTestId('signup-button')).toBeEnabled();
            await page.getByRole('button', { name: /Already have an account/ }).click();
            await expect(page.getByTestId('signin-button')).toBeVisible();
        });
    });

    test.describe('UI Test Page - All Button Types', () => {
        test.beforeEach(async ({ page }) => {
            await login(page);
            await navigateTo(page, 'UI Test');
        });

        for (const [type, names] of Object.entries({
            primary: ['Primary Button', 'With Icon'],
            secondary: ['Secondary Button'],
            danger: ['Remove Item'],
            success: ['Save Changes'],
        })) {
            test(`should test ${type} buttons`, async ({ page }) => {
                for (const name of names) {
                    const button = page.getByRole('button', { name, exact: true }).first();
                    await expect(button).toBeEnabled();
                    await button.click();
                }
            });
        }

        test('should test disabled and loading buttons', async ({ page }) => {
            await expect(page.getByRole('button', { name: 'Disabled', exact: true })).toBeDisabled();
            await page.getByRole('button', { name: 'Click to Load' }).click();
            await expect(page.getByRole('button', { name: 'Loading...' })).toBeVisible();
        });

        test('should test icon-only buttons', async ({ page }) => {
            for (const title of ['Edit', 'Delete']) {
                await expect(page.locator(`button[title="${title}"]`).first()).toBeEnabled();
            }
        });

        test('should test modal buttons', async ({ page }) => {
            await page.getByRole('button', { name: 'Open Modal' }).click();
            await expect(getDialog(page)).toHaveAccessibleName('Test Modal');
            await page.keyboard.press('Escape');
            await expect(getDialog(page)).toBeHidden();

            await page.getByRole('button', { name: 'Open Confirm Dialog' }).click();
            await getDialog(page).getByRole('button', { name: 'Yes, Continue' }).click();
            await expect(getDialog(page)).toBeHidden();
            await expect(page.getByRole('alert')).toContainText('Action confirmed!');
        });

        test('should test toast buttons', async ({ page }) => {
            for (const type of ['Success', 'Error', 'Info']) {
                await page.getByRole('button', { name: `Show ${type} Toast` }).click();
                await expect(page.getByRole('alert')).toContainText(new RegExp(type, 'i'));
            }
        });
    });

    test.describe('App Buttons', () => {
        test.beforeEach(async ({ page }) => {
            await login(page);
        });

        test('should test navigation buttons', async ({ page }) => {
            for (const name of ['Dashboard', 'Tasks', 'Calendar', 'Shopping', 'Meals', 'Money', 'Contacts', 'Family', 'Family Tree', 'Messages', 'Settings']) {
                await navigateTo(page, name);
            }
        });

        test('should test add/create buttons on each page', async ({ page }) => {
            for (const form of ADD_FORMS) {
                const dialog = await openAddForm(page, form.page);
                await dialog.getByRole('button', { name: 'Cancel' }).click();
                await expect(dialog).toBeHidden();
            }
        });

        test('should test edit and delete buttons', async ({ page }) => {
            const tasks = new TasksPage(page);
            const title = unique('Task');
            await tasks.goto();
            await tasks.addTask({ title });
            await expect(getItemButton(page, title, 'Edit task')).toBeEnabled();
            await expect(getItemButton(page, title, 'Delete task')).toBeEnabled();
        });

        test('should test settings page buttons', async ({ page }) => {
            await navigateTo(page, 'Settings');
            await expect(page.locator('main').getByRole('button', { name: /save/i }).first()).toBeEnabled();
        });

        test('should test money page buttons', async ({ page }) => {
            await navigateTo(page, 'Money');
            for (const name of ['Transactions', 'Budgets', 'Charts']) {
                await page.locator('main').getByRole('button', { name, exact: true }).click();
            }
            await page.locator('main').getByRole('button', { name: 'Budgets', exact: true }).click();
            await page.getByRole('button', { name: 'Add Budget' }).click();
            await expect(getDialog(page).getByLabel('Budget category')).toBeVisible();
        });

        test('should test calendar navigation buttons', async ({ page }) => {
            await navigateTo(page, 'Calendar');
            const title = page.locator('main h3').first();
            const thisMonth = await title.innerText();

            await page.getByRole('button', { name: 'Next period' }).click();
            await expect(title).not.toHaveText(thisMonth);
            await page.getByRole('button', { name: 'Previous period' }).click();
            await expect(title).toHaveText(thisMonth);
            await page.getByRole('button', { name: 'Next period' }).click();
            await page.getByRole('button', { name: 'Today', exact: true }).click();
            await expect(title).toHaveText(thisMonth);

            for (const [name, view] of [['Week', 'timeGridWeek'], ['Day', 'timeGridDay'], ['List', 'listWeek'], ['Month', 'dayGridMonth']]) {
                await page.getByRole('button', { name, exact: true }).click();
                await expect(page.locator(`.fc-${view}-view`)).toBeVisible();
            }
        });

        test('should test family tree buttons', async ({ page }) => {
            await navigateTo(page, 'Family Tree');
            await page.getByRole('button', { name: 'Add Relationship' }).click();
            await expect(getDialog(page).locator('#person')).toBeVisible();
        });

        test('should test shopping list checkbox/complete buttons', async ({ page }) => {
            const shopping = new ShoppingPage(page);
            const name = unique('Item');
            await shopping.goto();
            await shopping.addItem({ name, quantity: '1' });
            await shopping.getItemCheckbox(name).click();
            await expect(shopping.getItemCheckbox(name)).toBeChecked();
            await shopping.getItemCheckbox(name).click();
            await expect(shopping.getItemCheckbox(name)).not.toBeChecked();
        });

        test('should test notification bell button', async ({ page }) => {
            const heading = page.getByRole('heading', { name: 'Notifications', exact: true });
            await page.getByRole('button', { name: 'View notifications' }).click();
            await expect(heading).toBeVisible();
            await page.getByRole('button', { name: 'Close notifications' }).click();
            await expect(heading).toBeHidden();
        });

        test('should have no broken buttons on any page', async ({ page }) => {
            const errors: string[] = [];
            page.on('pageerror', error => errors.push(error.message));
            for (const { page: name } of ADD_FORMS) {
                await navigateTo(page, name);
                expect(await page.locator('main button:visible').count(), name).toBeGreaterThan(0);
            }
            expect(errors).toEqual([]);
        });
    });
});

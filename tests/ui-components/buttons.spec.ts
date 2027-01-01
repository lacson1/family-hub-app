import { test, expect } from '@playwright/test';
import { expectOnPage, login, navigateTo } from '../utils/auth-helpers';
import { ADD_FORMS, getDialog, getItemButton, openAddForm } from '../utils/ui-helpers';
import { TasksPage } from '../page-objects/TasksPage';
import { ShoppingPage } from '../page-objects/ShoppingPage';
import { ContactsPage } from '../page-objects/ContactsPage';
import { faker } from '@faker-js/faker';

test.describe('Buttons - UI Components', () => {
    test.beforeEach(async ({ page }) => {
        await login(page);
    });

    test.describe('Navigation Buttons', () => {
        const pages = [
            ['Tasks', 'Family Tasks'],
            ['Shopping', 'Shopping List'],
            ['Meals', 'Meals'],
            ['Money', 'Money Management'],
            ['Contacts', 'Contacts'],
            ['Family', 'Family Members'],
        ];
        for (const [name, heading] of pages) {
            test(`should navigate to ${name} page when ${name} button is clicked`, async ({ page }) => {
                await navigateTo(page, name);
                await expect(page.locator('main').getByRole('heading', { name: heading, exact: true })).toBeVisible();
            });
        }

        test('should navigate to Calendar page when Calendar button is clicked', async ({ page }) => {
            await navigateTo(page, 'Calendar');
            await expect(page.locator('.fc')).toBeVisible();
        });

        test('should highlight active navigation button', async ({ page }) => {
            await navigateTo(page, 'Tasks');
            const current = page.locator('aside [aria-current="page"]');
            await expect(current).toHaveCount(1);
            await expect(current).toHaveText('Tasks');

            await navigateTo(page, 'Meals');
            await expect(current).toHaveCount(1);
            await expect(current).toHaveText('Meals');
        });
    });

    test.describe('Action Buttons - Add/Create', () => {
        for (const form of ADD_FORMS) {
            test(`should open modal when ${form.button} button is clicked`, async ({ page }) => {
                const dialog = await openAddForm(page, form.page);
                await expect(dialog.locator('form')).toBeVisible();
            });
        }
    });

    test.describe('Action Buttons - Edit', () => {
        test('should show edit button on hover or in item actions', async ({ page }) => {
            const tasks = new TasksPage(page);
            const title = `Edit button ${faker.string.uuid()}`;
            await tasks.goto();
            await tasks.addTask({ title });
            await expect(getItemButton(page, title, 'Edit task')).toBeVisible();
        });

        test('should open edit modal when edit button is clicked', async ({ page }) => {
            const shopping = new ShoppingPage(page);
            const name = `Edit item ${faker.string.uuid()}`;
            await shopping.goto();
            await shopping.addItem({ name, quantity: '1' });
            await getItemButton(page, name, 'Edit item').click();
            await expect(shopping.itemNameInput).toHaveValue(name);
        });
    });

    test.describe('Action Buttons - Delete', () => {
        test('should show delete button in item actions', async ({ page }) => {
            const tasks = new TasksPage(page);
            const title = `Delete button ${faker.string.uuid()}`;
            await tasks.goto();
            await tasks.addTask({ title });
            await expect(getItemButton(page, title, 'Delete task')).toBeVisible();
        });

        test('should show confirmation dialog when delete button is clicked', async ({ page }) => {
            const shopping = new ShoppingPage(page);
            const name = `Delete item ${faker.string.uuid()}`;
            await shopping.goto();
            await shopping.addItem({ name, quantity: '1' });
            await getItemButton(page, name, 'Delete item').click();
            await expect(getDialog(page)).toContainText('Confirm Delete');
            await shopping.expectItemVisible(name);
        });
    });

    test.describe('Form Buttons - Submit and Cancel', () => {
        test('should have Submit button in add task form', async ({ page }) => {
            const dialog = await openAddForm(page, 'Tasks');
            await expect(dialog.getByRole('button', { name: 'Add Task', exact: true })).toHaveAttribute('type', 'submit');
        });

        test('should have Cancel button in forms', async ({ page }) => {
            const dialog = await openAddForm(page, 'Calendar');
            await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeVisible();
        });

        test('should close form when Cancel button is clicked', async ({ page }) => {
            const dialog = await openAddForm(page, 'Contacts');
            await dialog.getByRole('button', { name: 'Cancel' }).click();
            await expect(dialog).toBeHidden();
        });
    });

    test.describe('Button Disabled States', () => {
        test.beforeEach(async ({ page }) => {
            await navigateTo(page, 'UI Test');
        });

        test('should show disabled state on buttons when appropriate', async ({ page }) => {
            await expect(page.getByRole('button', { name: 'Disabled', exact: true })).toBeDisabled();
            await expect(page.getByRole('button', { name: 'Primary Button' })).toBeEnabled();
        });

        test('should have proper visual styling for disabled buttons', async ({ page }) => {
            const disabledButton = page.getByRole('button', { name: 'Disabled', exact: true });
            await expect(disabledButton).toHaveCSS('opacity', '0.5');
            await expect(disabledButton).toHaveCSS('cursor', 'not-allowed');
        });
    });

    test.describe('Icon Buttons', () => {
        test('should have close button (X icon) in modals', async ({ page }) => {
            for (const form of ADD_FORMS) {
                const dialog = await openAddForm(page, form.page);
                await dialog.getByRole('button', { name: 'Close modal' }).click();
                await expect(dialog).toBeHidden();
            }
        });

        test('should show notification icon button', async ({ page }) => {
            await expect(page.getByRole('button', { name: 'View notifications' })).toBeVisible();
        });
    });

    test.describe('Button Hover Effects', () => {
        test('should show hover effect on action buttons', async ({ page, isMobile }) => {
            await navigateTo(page, 'Tasks');
            const addButton = new TasksPage(page).addTaskButton;
            const color = () => addButton.evaluate(el => getComputedStyle(el).backgroundColor);
            const before = await color();
            await addButton.hover();
            // Touch screens don't hover
            if (isMobile) expect(await color()).toBe(before);
            else await expect.poll(color).not.toBe(before);
        });
    });

    test.describe('Button Keyboard Navigation', () => {
        test('should activate button with Enter key', async ({ page }) => {
            await page.locator('main').getByRole('button', { name: 'View All' }).nth(1).focus();
            await page.keyboard.press('Enter');
            await expectOnPage(page, 'Tasks');
        });

        test('should activate button with Space key', async ({ page }) => {
            await navigateTo(page, 'Tasks');
            await new TasksPage(page).addTaskButton.focus();
            await page.keyboard.press('Space');
            await expect(getDialog(page)).toBeVisible();
        });
    });

    test.describe('Button Groups', () => {
        test('should show button group in forms (Cancel and Submit)', async ({ page }) => {
            for (const form of ADD_FORMS) {
                const dialog = await openAddForm(page, form.page);
                await expect(dialog.locator('button[type="submit"]')).toBeVisible();
                await dialog.getByRole('button', { name: 'Cancel' }).click();
                await expect(dialog).toBeHidden();
            }
        });

        test('should show button group in confirm dialogs', async ({ page }) => {
            const contacts = new ContactsPage(page);
            const name = `Confirm ${faker.string.uuid()}`;
            await contacts.goto();
            await contacts.addContact({ name, category: 'Other' });
            await getItemButton(page, name, 'Delete contact').click();
            await expect(getDialog(page).getByRole('button', { name: 'Cancel' })).toBeVisible();
            await expect(getDialog(page).getByRole('button', { name: 'Delete', exact: true })).toBeVisible();
        });
    });

    test.describe('Special Buttons', () => {
        test('should show profile button or user menu button', async ({ page }) => {
            const menuButton = page.getByRole('button', { name: 'Open menu' });
            if (await menuButton.isVisible()) await menuButton.click();
            await page.locator('aside').getByRole('button').last().click();
            await expect(page.getByRole('button', { name: 'Sign Out' })).toBeVisible();
        });

        test('should open the navigation from the menu button on mobile view', async ({ page }) => {
            await page.setViewportSize({ width: 375, height: 667 });
            await expect(page.locator('aside')).not.toBeInViewport();
            await page.getByRole('button', { name: 'Open menu' }).click();
            await expect(page.locator('aside').getByRole('button', { name: 'Tasks', exact: true })).toBeInViewport();
        });
    });

    test.describe('Button Loading States', () => {
        test('should show loading state during an action', async ({ page }) => {
            await navigateTo(page, 'UI Test');
            await page.getByRole('button', { name: 'Click to Load' }).click();
            await expect(page.getByRole('button', { name: 'Loading...' })).toBeVisible();
            await expect(page.getByRole('button', { name: 'Click to Load' })).toBeVisible();
        });
    });

    test.describe('Button Accessibility', () => {
        test('should have a name on every button', async ({ page }) => {
            for (const { page: name } of ADD_FORMS) {
                await navigateTo(page, name);
                const unnamed = await page.locator('button:visible').evaluateAll(buttons => buttons
                    .filter(button => !(button.textContent?.trim() || button.getAttribute('aria-label') || button.getAttribute('title')))
                    .map(button => button.outerHTML));
                expect(unnamed, name).toEqual([]);
            }
        });
    });
});

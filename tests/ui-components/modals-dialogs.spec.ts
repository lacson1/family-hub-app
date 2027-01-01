import { test, expect } from '@playwright/test';
import { login, navigateTo } from '../utils/auth-helpers';
import { getDialog, getItemButton, openAddForm } from '../utils/ui-helpers';
import { TasksPage } from '../page-objects/TasksPage';
import { ShoppingPage } from '../page-objects/ShoppingPage';
import { faker } from '@faker-js/faker';

test.describe('Modals and Dialogs - UI Components', () => {
    test.beforeEach(async ({ page }) => {
        await login(page);
    });

    test.describe('Modal Component', () => {
        test('should open and close modal via close button', async ({ page }) => {
            const dialog = await openAddForm(page, 'Tasks');
            await dialog.getByRole('button', { name: 'Close modal' }).click();
            await expect(dialog).toBeHidden();
        });

        test('should close modal via ESC key', async ({ page }) => {
            for (const name of ['Tasks', 'Calendar'] as const) {
                const dialog = await openAddForm(page, name);
                await page.keyboard.press('Escape');
                await expect(dialog).toBeHidden();
            }
        });

        test('should display modal title correctly', async ({ page }) => {
            const dialog = await openAddForm(page, 'Contacts');
            await expect(dialog.getByRole('heading').first()).toHaveText(/Add .*Contact/);
        });

        test('should maintain form data when modal is open', async ({ page }) => {
            await openAddForm(page, 'Tasks');
            const tasks = new TasksPage(page);
            await tasks.taskTitleInput.fill('Test Task Title');
            await tasks.taskPrioritySelect.selectOption('high');
            await expect(tasks.taskTitleInput).toHaveValue('Test Task Title');
        });
    });

    test.describe('ConfirmDialog Component', () => {
        let shopping: ShoppingPage;
        let name: string;

        test.beforeEach(async ({ page }) => {
            shopping = new ShoppingPage(page);
            name = `Confirm ${faker.string.uuid()}`;
            await shopping.goto();
            await shopping.addItem({ name, quantity: '1' });
            await getItemButton(page, name, 'Delete item').click();
        });

        test('should show confirmation message in dialog', async ({ page }) => {
            await expect(getDialog(page).getByRole('heading')).toHaveText('Confirm Delete');
            await expect(getDialog(page).getByText(/are you sure/i)).toBeVisible();
        });

        test('should keep the item when Cancel is clicked', async ({ page }) => {
            await getDialog(page).getByRole('button', { name: 'Cancel' }).click();
            await expect(getDialog(page)).toBeHidden();
            await shopping.expectItemVisible(name);
        });

        test('should keep the item when the dialog is closed with ESC', async ({ page }) => {
            await page.keyboard.press('Escape');
            await expect(getDialog(page)).toBeHidden();
            await shopping.expectItemVisible(name);
        });

        test('should delete the item when Delete is clicked', async ({ page }) => {
            await getDialog(page).getByRole('button', { name: 'Delete', exact: true }).click();
            await shopping.expectItemNotVisible(name);
        });
    });

    test.describe('Toast Notifications', () => {
        test('should display success toast after successful action', async ({ page }) => {
            const tasks = new TasksPage(page);
            await tasks.goto();
            await tasks.addTask({ title: `Toast ${faker.string.uuid()}` });
            await expect(page.getByRole('alert')).toContainText(/task/i);
        });

        test('should allow toast to be manually closed', async ({ page }) => {
            await navigateTo(page, 'UI Test');
            await page.getByRole('button', { name: 'Show Success Toast' }).click();
            await page.getByRole('button', { name: 'Close notification' }).click();
            await expect(page.getByRole('alert')).toBeHidden({ timeout: 1000 });
        });

        test('should display toast with appropriate styling based on type', async ({ page }) => {
            await navigateTo(page, 'UI Test');
            for (const [type, color] of [['Success', 'bg-green-500'], ['Error', 'bg-red-500'], ['Info', 'bg-blue-500']]) {
                await page.getByRole('button', { name: `Show ${type} Toast` }).click();
                await expect(page.getByRole('alert').locator(`.${color}`)).toBeVisible();
            }
        });
    });

    test.describe('Modal Accessibility', () => {
        test('should have proper ARIA labels on modal elements', async ({ page }) => {
            const dialog = await openAddForm(page, 'Calendar');
            await expect(dialog).toHaveAccessibleName('Add Event');
            await expect(dialog).toHaveAttribute('aria-modal', 'true');
            await expect(dialog.getByRole('button', { name: 'Close modal' })).toBeVisible();
        });

        test('should trap focus within modal', async ({ page }) => {
            const dialog = await openAddForm(page, 'Shopping');
            const fields = await dialog.locator('button, input, select, textarea').count();
            for (const key of ['Tab', 'Shift+Tab']) {
                for (let i = 0; i < fields + 2; i++) {
                    await page.keyboard.press(key);
                    await expect(dialog.locator(':focus')).toHaveCount(1);
                }
            }
        });

        test('should return focus to the button that opened the modal', async ({ page }) => {
            await navigateTo(page, 'Tasks');
            const { addTaskButton } = new TasksPage(page);
            await addTaskButton.focus();
            await page.keyboard.press('Enter');
            await expect(getDialog(page)).toBeVisible();
            await page.keyboard.press('Escape');
            await expect(addTaskButton).toBeFocused();
        });
    });

    test.describe('Modal Animations', () => {
        test('should have scale-in animation on modal content', async ({ page }) => {
            const dialog = await openAddForm(page, 'Money');
            await expect(dialog).toHaveCSS('animation-name', /scale/i);
        });
    });
});

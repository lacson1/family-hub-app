import { test, expect, type Page } from '@playwright/test';
import { DashboardPage } from './page-objects/DashboardPage';
import { MealsPage } from './page-objects/MealsPage';
import { TasksPage } from './page-objects/TasksPage';
import { createTestUser, login } from './utils/auth-helpers';
import { daysFromNow, unique } from './utils/ui-helpers';
import { faker } from '@faker-js/faker';

// Notifications belong to the whole family, so each test that changes them gets its own
async function loginWithNotification(page: Page) {
    const user = { name: 'Notified User', email: faker.string.uuid() + '@example.com', password: 'TestPassword123!' };
    await createTestUser(user);
    await login(page, user);

    const meals = new MealsPage(page);
    await meals.goto();
    await meals.addMeal({ name: 'Soup', type: 'lunch', date: daysFromNow(0) });

    await new DashboardPage(page).openNotifications();
    await expect(page.getByText(/"Soup" scheduled for lunch/)).toBeVisible();
}

test.describe('Notifications', () => {
    test('should display notifications panel', async ({ page }) => {
        await login(page);
        await new DashboardPage(page).openNotifications();
        await expect(page.getByRole('heading', { name: 'Notifications', exact: true })).toBeVisible();
    });

    test('should show notification when task is created', async ({ page }) => {
        await login(page);
        const tasksPage = new TasksPage(page);
        await tasksPage.goto();

        const title = unique('Task');
        await tasksPage.addTask({ title });

        await new DashboardPage(page).openNotifications();
        await expect(page.getByText(`Task "${title}" has been assigned`)).toBeVisible();
    });

    test('should mark notification as read', async ({ page }) => {
        await loginWithNotification(page);
        const markAsRead = page.getByRole('button', { name: 'Mark as read' });
        await expect(markAsRead).toHaveCount(1);
        await markAsRead.click();
        await expect(markAsRead).toHaveCount(0);

        // It is still read after a reload
        await page.reload();
        await new DashboardPage(page).openNotifications();
        await expect(page.getByRole('button', { name: 'Clear read' })).toBeVisible();
        await expect(markAsRead).toHaveCount(0);
    });

    test('should clear all notifications', async ({ page }) => {
        await loginWithNotification(page);
        await page.getByRole('button', { name: 'Mark all read' }).click();
        await page.getByRole('button', { name: 'Clear read' }).click();
        await expect(page.getByText('No notifications yet')).toBeVisible();
    });
});

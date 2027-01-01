import { Page, expect } from '@playwright/test';
import { expectOnPage, logout, navigateTo } from '../utils/auth-helpers';

export class DashboardPage {
    constructor(private page: Page) { }

    get notificationsButton() {
        return this.page.getByRole('button', { name: 'View notifications' });
    }

    // Actions
    async goto() {
        await this.page.goto('/');
        await this.page.waitForLoadState('networkidle');
    }

    async navigateToTasks() {
        await navigateTo(this.page, 'Tasks');
    }

    async navigateToCalendar() {
        await navigateTo(this.page, 'Calendar');
    }

    async navigateToFamilyTree() {
        await navigateTo(this.page, 'Family');
    }

    async navigateToShopping() {
        await navigateTo(this.page, 'Shopping');
    }

    async navigateToMeals() {
        await navigateTo(this.page, 'Meals');
    }

    async navigateToMoney() {
        await navigateTo(this.page, 'Money');
    }

    async navigateToHome() {
        await this.page.goto('/');
        await this.page.waitForLoadState('networkidle');
    }

    async navigateToContacts() {
        await navigateTo(this.page, 'Contacts');
    }

    async navigateToSettings() {
        await navigateTo(this.page, 'Settings');
    }

    async openNotifications() {
        await this.notificationsButton.click();
    }

    async logout() {
        await logout(this.page);
    }

    // Assertions
    async expectDashboardLoaded() {
        await expect(this.page.getByTestId('family-switcher')).toBeVisible({ timeout: 10000 });
    }

    async expectOnTasksView() {
        await expectOnPage(this.page, 'Tasks');
    }

    async expectOnCalendarView() {
        await expectOnPage(this.page, 'Calendar');
    }

    async expectOnFamilyTreeView() {
        await expectOnPage(this.page, 'Family');
    }
}

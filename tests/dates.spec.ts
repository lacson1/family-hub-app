import { test, expect } from '@playwright/test';
import { createTestUser, login } from './utils/auth-helpers';
import { getDialog, unique } from './utils/ui-helpers';
import { FamilyTreePage } from './page-objects/FamilyTreePage';
import { MealsPage } from './page-objects/MealsPage';
import { MoneyPage } from './page-objects/MoneyPage';
import { TasksPage } from './page-objects/TasksPage';
import { faker } from '@faker-js/faker';

// Dates have no time zone: they must be the same day everywhere, whatever day it is in UTC
for (const { timezoneId, now } of [
    { timezoneId: 'America/Los_Angeles', now: '2027-01-15T04:00:00Z' }, // Thursday January 14 at 20:00
    { timezoneId: 'Pacific/Auckland', now: '2027-01-13T20:00:00Z' }, // Thursday January 14 at 09:00
]) {
    test.describe(`Dates in ${timezoneId}`, () => {
        test.use({ timezoneId, locale: 'en-US' });

        test.beforeEach(async ({ page }) => {
            const user = { name: 'Dates User', email: `${faker.string.uuid()}@example.com`, password: 'TestPassword123!' };
            await createTestUser(user);
            await page.clock.setFixedTime(now);
            await login(page, user);
        });

        test('should show the due date of a task', async ({ page }) => {
            const familyTreePage = new FamilyTreePage(page);
            const assignee = unique('Member');
            await familyTreePage.goto();
            await familyTreePage.addMember({ name: assignee, role: 'Child' });

            const tasksPage = new TasksPage(page);
            await tasksPage.goto();
            await tasksPage.addTask({ title: unique('Task'), assignee, dueDate: '2027-01-03' });
            await expect(page.locator('main').getByText('Due 01/03/2027')).toBeVisible();
        });

        test('should show transactions on their day and in their month', async ({ page }) => {
            const moneyPage = new MoneyPage(page);
            await moneyPage.goto();

            await moneyPage.addTransactionButton.click();
            await expect(getDialog(page).getByLabel('Transaction date')).toHaveValue('2027-01-14');
            await page.reload();
            await moneyPage.goto();

            await moneyPage.addTransaction({ type: 'expense', category: 'Groceries', amount: '10', date: '2027-01-01' });
            await expect(page.locator('main').getByText('1/1/2027')).toBeVisible();
            await moneyPage.openTab('Charts');
            await expect(page.locator('main').getByText('Jan 2027')).toBeVisible();
        });

        test("should show this week's meals on their day", async ({ page }) => {
            const mealsPage = new MealsPage(page);
            await mealsPage.goto();
            for (const date of ['2027-01-10', '2027-01-16']) {
                const name = unique('Meal');
                await mealsPage.addMeal({ name, type: 'dinner', date });
                await mealsPage.expectMealVisible(name);
            }
            for (const day of ['Sun - Jan 10', 'Sat - Jan 16']) {
                await expect(page.locator('main').getByText(day)).toBeVisible();
            }
        });

        test('should show the birth date of a member', async ({ page }) => {
            const familyTreePage = new FamilyTreePage(page);
            const name = unique('Member');
            await familyTreePage.goto();
            await familyTreePage.addMember({ name, role: 'Child', birthDate: '2017-01-14' });
            await familyTreePage.gotoTree();
            await expect(familyTreePage.getMember(name).locator('..')).toContainText('Age: 10');
            await page.locator('main').getByTitle('View details').click();
            await expect(page.getByText('10 years old • Born 1/14/2017')).toBeVisible();
        });
    });
}

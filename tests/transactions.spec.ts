import { test, expect } from '@playwright/test';
import { DashboardPage } from './page-objects/DashboardPage';
import { MoneyPage } from './page-objects/MoneyPage';
import { createTestUser, login } from './utils/auth-helpers';
import { daysFromNow, getDialog, unique } from './utils/ui-helpers';
import { faker } from '@faker-js/faker';

test.describe('Money Management', () => {
    let moneyPage: MoneyPage;
    let dashboardPage: DashboardPage;

    test.beforeEach(async ({ page }) => {
        await login(page);
        dashboardPage = new DashboardPage(page);
        moneyPage = new MoneyPage(page);
        await dashboardPage.navigateToMoney();
    });

    test('should display money management page', async () => {
        await expect(moneyPage.addTransactionButton).toBeVisible();
    });

    test('should add an income transaction', async () => {
        const description = unique('Transaction');
        const today = daysFromNow(0);

        await moneyPage.addTransaction({
            type: 'income',
            category: 'Salary',
            amount: '5000',
            date: today,
            description: description,
        });

        await moneyPage.expectTransactionVisible(description);
    });

    test('should add an expense transaction', async () => {
        const description = unique('Transaction');
        const today = daysFromNow(0);

        await moneyPage.addTransaction({
            type: 'expense',
            category: 'Groceries',
            amount: '150',
            date: today,
            description: description,
        });

        await moneyPage.expectTransactionVisible(description);
    });

    test('should delete a transaction', async () => {
        const description = unique('Transaction');
        const today = daysFromNow(0);

        // Add a transaction
        await moneyPage.addTransaction({
            type: 'expense',
            category: 'Entertainment',
            amount: '50',
            date: today,
            description: description,
        });

        await moneyPage.expectTransactionVisible(description);

        // Delete the transaction
        await moneyPage.deleteTransaction(description);

        // Transaction should no longer be visible
        await expect(moneyPage.getTransaction(description)).toBeHidden();
    });

    test('should display charts and analytics', async () => {
        // Add some transactions
        const today = daysFromNow(0);

        await moneyPage.addTransaction({
            type: 'income',
            category: 'Salary',
            amount: '3000',
            date: today,
            description: 'Monthly salary',
        });

        await moneyPage.addTransaction({
            type: 'expense',
            category: 'Rent/Mortgage',
            amount: '1200',
            date: today,
            description: 'Monthly rent',
        });

        // Charts should be visible
        await moneyPage.expectChartsVisible();
    });
});

test.describe('Budgets', () => {
    let moneyPage: MoneyPage;

    // A new family each time: a category has one budget per period
    test.beforeEach(async ({ page }) => {
        const user = { name: 'Budget User', email: `${faker.string.uuid()}@example.com`, password: 'TestPassword123!' };
        await createTestUser(user);
        await page.clock.setFixedTime('2027-02-10T12:00:00Z');
        await login(page, user);
        moneyPage = new MoneyPage(page);
        await moneyPage.goto();
    });

    test('should start without budgets', async ({ page }) => {
        await moneyPage.openTab('Budgets');
        await expect(page.getByRole('heading', { name: 'No budgets yet' })).toBeVisible();
    });

    test('should keep budgets after a reload', async ({ page }) => {
        const main = page.locator('main');
        const reload = async () => {
            await page.reload();
            await moneyPage.goto();
            await moneyPage.openTab('Budgets');
        };

        await moneyPage.addBudget({ category: 'Healthcare', amount: '1000', period: 'monthly' });
        await reload();
        await moneyPage.expectBudgetVisible('Healthcare');
        await expect(main.getByText('$0.00 of $1000.00')).toBeVisible();

        await moneyPage.editBudget('Healthcare', { amount: '250.50' });
        await expect(main.getByText('$0.00 of $250.50')).toBeVisible();
        await reload();
        await expect(main.getByText('$0.00 of $250.50')).toBeVisible();

        await moneyPage.deleteBudget('Healthcare');
        await expect(moneyPage.getBudget('Healthcare')).toBeHidden();
        await reload();
        await expect(page.getByRole('heading', { name: 'No budgets yet' })).toBeVisible();
    });

    test('should not create a second budget for the same category and period', async ({ page }) => {
        await moneyPage.addBudget({ category: 'Healthcare', amount: '1000', period: 'monthly' });
        await moneyPage.addBudget({ category: 'Healthcare', amount: '9000', period: 'yearly' });
        await expect(moneyPage.getBudget('Healthcare')).toHaveCount(2);

        await moneyPage.addBudgetButton.click();
        const dialog = getDialog(page);
        await dialog.getByLabel('Budget category').selectOption('Healthcare');
        await dialog.getByPlaceholder('0.00').fill('5');
        await dialog.getByRole('button', { name: 'Create Budget' }).click();
        await expect(page.getByText('There is already a monthly budget for Healthcare')).toBeVisible();
        await expect(moneyPage.getBudget('Healthcare')).toHaveCount(2);
    });

    test('should count only the spending of the current period', async ({ page }) => {
        for (const [amount, date] of [['10', '2027-02-01'], ['20', '2027-01-31'], ['40', '2026-12-31']]) {
            await moneyPage.addTransaction({ type: 'expense', category: 'Groceries', amount, date });
        }
        await moneyPage.addBudget({ category: 'Groceries', amount: '100', period: 'monthly' });
        await moneyPage.addBudget({ category: 'Groceries', amount: '1000', period: 'yearly' });
        await expect(page.locator('main').getByText('$10.00 of $100.00')).toBeVisible();
        await expect(page.locator('main').getByText('$30.00 of $1000.00')).toBeVisible();
    });
});

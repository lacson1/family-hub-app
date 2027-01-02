import { Page, expect } from '@playwright/test';
import { navigateTo } from '../utils/auth-helpers';
import { confirmDelete, getDialog, getItemButton, submitDialog } from '../utils/ui-helpers';

export class MoneyPage {
    constructor(private page: Page) { }

    get addTransactionButton() {
        return this.page.locator('main').getByRole('button', { name: 'Add Transaction', exact: true });
    }

    get addBudgetButton() {
        return this.page.locator('main').getByRole('button', { name: 'Add Budget', exact: true });
    }

    getTransaction(description: string) {
        return this.page.locator('main').getByText(description, { exact: true });
    }

    getBudget(category: string) {
        return this.page.locator('main').getByRole('heading', { name: category, exact: true });
    }

    async goto() {
        await navigateTo(this.page, 'Money');
    }

    async openTab(name: 'Transactions' | 'Budgets' | 'Charts') {
        await this.page.locator('main').getByRole('button', { name, exact: true }).click();
    }

    async addTransaction(transaction: { type: 'income' | 'expense'; category: string; amount: string; date: string; description?: string }) {
        await this.addTransactionButton.click();
        const dialog = getDialog(this.page);
        await dialog.getByRole('button', { name: new RegExp(`^${transaction.type}$`, 'i') }).click();
        await dialog.getByLabel('Category').selectOption(transaction.category);
        await dialog.getByPlaceholder('0.00').fill(transaction.amount);
        await dialog.getByLabel('Transaction date').fill(transaction.date);
        if (transaction.description) await dialog.getByPlaceholder('Add a note...').fill(transaction.description);
        await submitDialog(this.page);
        await this.openTab('Transactions');
    }

    async addBudget(budget: { category: string; amount: string; period: 'monthly' | 'yearly' }) {
        await this.openTab('Budgets');
        await this.addBudgetButton.click();
        const dialog = getDialog(this.page);
        await dialog.getByLabel('Budget category').selectOption(budget.category);
        await dialog.getByPlaceholder('0.00').fill(budget.amount);
        await dialog.getByRole('button', { name: new RegExp(`^${budget.period}$`, 'i') }).click();
        await submitDialog(this.page);
    }

    async editBudget(category: string, newData: { amount: string }) {
        await getItemButton(this.page, category, 'Edit budget').click();
        await getDialog(this.page).getByPlaceholder('0.00').fill(newData.amount);
        await submitDialog(this.page);
    }

    async deleteBudget(category: string) {
        await getItemButton(this.page, category, 'Delete budget').click();
        await confirmDelete(this.page);
    }

    async deleteTransaction(description: string) {
        await getItemButton(this.page, description, 'Delete transaction').click();
        await confirmDelete(this.page);
    }

    async expectTransactionVisible(description: string) {
        await expect(this.getTransaction(description)).toBeVisible();
    }

    async expectBudgetVisible(category: string) {
        await expect(this.getBudget(category)).toBeVisible();
    }

    async expectChartsVisible() {
        await this.openTab('Charts');
        for (const chart of ['Top Income Sources', 'Top Expenses', 'Monthly Trend']) {
            await expect(this.page.locator('main').getByRole('heading', { name: chart })).toBeVisible();
        }
    }
}

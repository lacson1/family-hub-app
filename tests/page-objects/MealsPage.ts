import { Page, expect } from '@playwright/test';
import { navigateTo } from '../utils/auth-helpers';
import { confirmDelete, getDialog, getItemButton, submitDialog } from '../utils/ui-helpers';

export class MealsPage {
    constructor(private page: Page) { }

    get addMealButton() {
        return this.page.locator('main').getByRole('button', { name: 'Add Meal', exact: true });
    }

    get mealNameInput() {
        return getDialog(this.page).getByLabel('Meal name');
    }

    get mealTypeSelect() {
        return getDialog(this.page).getByLabel('Select meal type');
    }

    get mealDateInput() {
        return getDialog(this.page).getByLabel('Meal date');
    }

    get mealNotesInput() {
        return getDialog(this.page).getByLabel('Meal notes');
    }

    get mealPrepTimeInput() {
        return getDialog(this.page).getByLabel('Prep time');
    }

    getMeal(name: string) {
        return this.page.locator('main').getByText(name, { exact: true });
    }

    async goto() {
        await navigateTo(this.page, 'Meals');
    }

    async addMeal(meal: { name: string; type: string; date: string; notes?: string; prepTime?: string }) {
        await this.addMealButton.click();
        await this.mealNameInput.fill(meal.name);
        await this.mealTypeSelect.selectOption(meal.type);
        await this.mealDateInput.fill(meal.date);
        if (meal.notes) await this.mealNotesInput.fill(meal.notes);
        if (meal.prepTime) await this.mealPrepTimeInput.fill(meal.prepTime);
        await submitDialog(this.page);
    }

    async editMeal(oldName: string, newData: { name?: string; type?: string; notes?: string }) {
        await getItemButton(this.page, oldName, 'Edit meal').click();
        if (newData.name) await this.mealNameInput.fill(newData.name);
        if (newData.type) await this.mealTypeSelect.selectOption(newData.type);
        if (newData.notes) await this.mealNotesInput.fill(newData.notes);
        await submitDialog(this.page);
    }

    async deleteMeal(name: string) {
        await getItemButton(this.page, name, 'Delete meal').click();
        await confirmDelete(this.page);
    }

    async markAsFavorite(name: string) {
        await getItemButton(this.page, name, 'Toggle favorite').click();
        await expect(getItemButton(this.page, name, 'Toggle favorite')).toHaveAttribute('title', 'Remove from favorites');
    }

    /** Show only the favorites */
    async filterFavorites() {
        await this.page.getByRole('button', { name: '⭐ Favorites' }).click();
    }

    async expectMealVisible(name: string) {
        await expect(this.getMeal(name)).toBeVisible();
    }

    async expectMealNotVisible(name: string) {
        await expect(this.getMeal(name)).toBeHidden();
    }
}

import { test, expect, type Page } from '@playwright/test';
import { API_BASE_URL } from '../utils/api-helpers';
import { createTestUser, login, navigateTo } from '../utils/auth-helpers';
import { ADD_FORMS, getDialog, openAddForm } from '../utils/ui-helpers';
import { faker } from '@faker-js/faker';

const TODAY = '2026-03-11'; // A Wednesday
const MEMBERS = [
    { name: 'Alex', role: 'Parent', color: 'bg-blue-500' },
    { name: 'Sam', role: 'Parent', color: 'bg-pink-500' },
    { name: 'Robin', role: 'Child', color: 'bg-green-500', generation: 1 },
];

/** Log in to a new family that always holds the same data, on the same day */
async function openSampleFamily(page: Page) {
    const user = { name: 'Alex', email: `${faker.string.uuid()}@example.com`, password: 'TestPassword123!' };
    await createTestUser(user);
    await page.clock.setFixedTime(`${TODAY}T10:00:00Z`);
    await login(page, user);

    const { cookies } = await page.context().storageState();
    const headers = { 'X-CSRF-Token': cookies.find(cookie => cookie.name === 'csrfToken')!.value };
    const add = async (path: string, data: object) => {
        const response = await page.request.post(`${API_BASE_URL}${path}`, { headers, data });
        expect(response.status(), await response.text()).toBe(201);
        return response.json();
    };

    const members = [];
    for (const member of MEMBERS) members.push(await add('/family-members', member));
    await add('/family-relationships', { person_id: members[0].id, related_person_id: members[1].id, relationship_type: 'spouse' });
    await add('/family-relationships', { person_id: members[0].id, related_person_id: members[2].id, relationship_type: 'parent' });

    await add('/tasks', { title: 'Water the plants', assigned_to: 'Alex', due_date: TODAY, priority: 'high' });
    await add('/tasks', { title: 'Tidy the garage', assigned_to: 'Sam', due_date: '2026-03-14', priority: 'low' });
    await add('/events', { title: 'Dentist', date: '2026-03-12', time: '09:30', type: 'personal', created_by: 'Alex' });
    await add('/events', { title: 'Family dinner', date: '2026-03-13', time: '18:00', type: 'family', created_by: 'Sam', description: 'At home' });
    await add('/shopping-items', { name: 'Milk', quantity: '2', category: 'Groceries', added_by: 'Alex' });
    await add('/shopping-items', { name: 'Soap', quantity: '1', category: 'Household', added_by: 'Sam' });
    await add('/meals', { name: 'Pancakes', meal_type: 'breakfast', date: TODAY, prep_time: '20 min', created_by: 'Alex' });
    await add('/meals', { name: 'Chicken curry', meal_type: 'dinner', date: '2026-03-12', created_by: 'Sam' });
    await add('/transactions', { type: 'income', category: 'Salary', amount: 3000, date: '2026-03-01', description: 'March salary', added_by: 'Alex' });
    await add('/transactions', { type: 'expense', category: 'Groceries', amount: 85.5, date: '2026-03-07', description: 'Weekly shop', added_by: 'Sam' });
    await add('/budgets', { category: 'Groceries', amount: 500, period: 'monthly', created_by: 'Alex' });
    await add('/budgets', { category: 'Utilities', amount: 200, period: 'monthly', created_by: 'Alex' });
    await add('/contacts', { name: 'Dr. Green', category: 'Medical', phone: '555-0100', email: 'green@example.com', created_by: 'Alex' });
    await add('/contacts', { name: 'Springfield School', category: 'School', phone: '555-0101', created_by: 'Alex' });

    await page.reload();
    await expect(page.getByTestId('family-switcher')).toBeVisible();
    await page.waitForLoadState('networkidle');
}

async function expectScreenshot(page: Page, name: string) {
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot(`${name}.png`, {
        fullPage: true,
        mask: [page.locator('aside').getByRole('button').last()], // Shows the new user's email address
    });
}

test.describe('Page Visual Tests', () => {
    test.beforeEach(async ({ page }) => {
        await openSampleFamily(page);
    });

    for (const name of ['Dashboard', 'Tasks', 'Calendar', 'Shopping', 'Meals', 'Money', 'Contacts', 'Family', 'Family Tree']) {
        test(`${name} page`, async ({ page }) => {
            await navigateTo(page, name);
            await expectScreenshot(page, name.toLowerCase().replace(' ', '-'));
        });
    }

    for (const form of ADD_FORMS) {
        test(`${form.button} form`, async ({ page }) => {
            await openAddForm(page, form.page);
            await expectScreenshot(page, form.button.toLowerCase().replace(' ', '-'));
        });
    }

    // The other views of a page: the page, the button that opens the view, and its screenshot
    for (const [name, button, screenshot] of [
        ['Calendar', 'List', 'calendar-list'],
        ['Money', 'Budgets', 'money-budgets'],
        ['Money', 'Charts', 'money-charts'],
        ['Meals', '📊 Insights', 'meals-insights'],
        ['Contacts', '🏥Medical', 'contacts-category'],
        ['Family Tree', 'Generations', 'family-tree-generations'],
    ]) {
        test(`${name} page, ${button} view`, async ({ page }) => {
            await navigateTo(page, name);
            await page.locator('main').getByRole('button', { name: button, exact: true }).click();
            await expectScreenshot(page, screenshot);
        });
    }

    test('event details', async ({ page }) => {
        await navigateTo(page, 'Calendar');
        await page.locator('.fc-event').getByText('Family dinner').click();
        await expect(getDialog(page)).toBeVisible();
        await expectScreenshot(page, 'calendar-event-details');
    });

    test('meal search', async ({ page }) => {
        await navigateTo(page, 'Meals');
        await page.getByPlaceholder(/Search meals/).fill('chicken');
        await expect(page.getByText('Pancakes')).toBeHidden();
        await expectScreenshot(page, 'meals-search');
    });

    test('completed shopping item', async ({ page }) => {
        await navigateTo(page, 'Shopping');
        await page.getByRole('checkbox', { name: 'Milk' }).click();
        await expect(page.getByRole('checkbox', { name: 'Milk' })).toBeChecked();
        await expect(page.getByRole('alert')).toBeHidden();
        await expectScreenshot(page, 'shopping-completed');
    });
});

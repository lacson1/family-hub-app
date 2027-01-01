import { test, expect, type Page } from '@playwright/test';
import { API_BASE_URL } from '../utils/api-helpers';
import { createTestUser, expectOnPage, login, navigateTo } from '../utils/auth-helpers';
import { daysFromNow, unique } from '../utils/ui-helpers';
import { MealsPage } from '../page-objects/MealsPage';
import { MoneyPage } from '../page-objects/MoneyPage';
import { TasksPage } from '../page-objects/TasksPage';
import { faker } from '@faker-js/faker';

// A real 1x1 PNG: the server reads what it is sent
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

/** Call the API as the user who is logged in on the page */
async function api(page: Page, method: 'GET' | 'POST', path: string, options: Parameters<Page['request']['fetch']>[1] = {}) {
    const { cookies } = await page.context().storageState();
    return page.request.fetch(`${API_BASE_URL}${path}`, {
        method,
        headers: { 'X-CSRF-Token': cookies.find(cookie => cookie.name === 'csrfToken')!.value },
        ...options,
    });
}

test.beforeEach(async ({ page }) => {
    await login(page);
});

test.describe('Dashboard Component', () => {
    test('should display dashboard with an overview', async ({ page }) => {
        const main = page.locator('main');
        for (const card of ['Upcoming Events', 'Pending Tasks', 'Shopping Items', 'Family Members']) {
            await expect(main.getByText(card, { exact: true }).locator('xpath=following-sibling::p')).toHaveText(/^\d+$/);
        }
        for (const heading of [/'s Events$/, /'s Tasks$/, 'Recent Messages']) {
            await expect(main.getByRole('heading', { name: heading })).toBeVisible();
        }
    });

    test('should navigate to different sections from dashboard', async ({ page }) => {
        for (const [heading, destination] of [[/'s Events$/, 'Calendar'], [/'s Tasks$/, 'Tasks'], ['Recent Messages', 'Messages']] as const) {
            await navigateTo(page, 'Dashboard');
            await page.locator('main').getByRole('heading', { name: heading }).locator('..').getByRole('button', { name: 'View All' }).click();
            await expectOnPage(page, destination);
        }
    });

    test('should complete a task from the dashboard', async ({ page }) => {
        const user = { name: 'Dashboard User', email: `${faker.string.uuid()}@example.com`, password: 'TestPassword123!' };
        await createTestUser(user);
        await page.context().clearCookies();
        await login(page, user);
        const response = await api(page, 'POST', '/tasks', {
            data: { title: 'From the dashboard', assigned_to: 'Anyone', due_date: daysFromNow(0), priority: 'high' },
        });
        expect(response.status()).toBe(201);

        const checkbox = page.locator('main').getByRole('checkbox', { name: 'From the dashboard' });
        await checkbox.click();
        await expect(checkbox).toBeChecked();
    });
});

test.describe('Recurring Events', () => {
    for (const rule of [{ frequency: 'daily', interval: 1 }, { frequency: 'weekly', interval: 1, days_of_week: [1, 3] }]) {
        test(`should keep the rule of a ${rule.frequency} event`, async ({ page }) => {
            const title = unique('Recurring');
            const response = await api(page, 'POST', '/events', {
                data: { title, date: daysFromNow(1), time: '10:00', type: 'family', created_by: 'Test User', recurring_rule: rule },
            });
            expect(response.status()).toBe(201);

            const events = await (await api(page, 'GET', '/events')).json();
            expect(events.find((event: { title: string }) => event.title === title).recurring_rule).toEqual(rule);
        });
    }
});

test.describe('Photo Upload', () => {
    test('should upload meal photo', async ({ page, playwright }) => {
        const response = await api(page, 'POST', '/upload/meal-photo', {
            multipart: { 'meal-photo': { name: 'meal.png', mimeType: 'image/png', buffer: PNG } },
        });
        expect(response.ok()).toBe(true);

        const { files } = await response.json();
        const url = new URL(files.optimized, API_BASE_URL).href;
        const photo = await page.request.get(url);
        expect(photo.ok()).toBe(true);
        expect(photo.headers()['content-type']).toContain('image/');

        // Only the family can see it
        const stranger = await playwright.request.newContext();
        expect((await stranger.get(url)).status()).toBe(401);
        await stranger.dispose();
    });

    test('should reject a file that is not a photo', async ({ page }) => {
        const response = await api(page, 'POST', '/upload/meal-photo', {
            multipart: { 'meal-photo': { name: 'meal.html', mimeType: 'text/html', buffer: Buffer.from('<script>') } },
        });
        expect(response.status()).toBe(400);
    });
});

test.describe('Mobile', () => {
    test.use({ viewport: { width: 375, height: 667 } });

    test('should navigate from the menu on mobile', async ({ page }) => {
        for (const name of ['Tasks', 'Dashboard']) {
            await navigateTo(page, name);
            // The menu closes again, so it doesn't cover the page
            await expect(page.locator('aside')).not.toBeInViewport();
        }
    });

    test('should add and complete a task on mobile', async ({ page }) => {
        const tasks = new TasksPage(page);
        const title = unique('Mobile task');
        await tasks.goto();
        await tasks.addTask({ title });
        await tasks.completeTask(title);
    });
});

test.describe('Analytics Dashboards', () => {
    test('should display money dashboard with charts', async ({ page }) => {
        const money = new MoneyPage(page);
        await money.goto();
        await money.addTransaction({ type: 'expense', category: 'Groceries', amount: '25', date: daysFromNow(0) });
        await money.expectChartsVisible();
    });

    test('should display meal insights', async ({ page }) => {
        const meals = new MealsPage(page);
        await meals.goto();
        await meals.addMeal({ name: unique('Insight'), type: 'dinner', date: daysFromNow(0) });
        await page.getByRole('button', { name: /Insights/ }).click();
        await expect(page.locator('main svg.recharts-surface').first()).toBeVisible();
    });
});

test.describe('API Endpoints', () => {
    test('should fetch dashboard summary', async ({ page }) => {
        const response = await api(page, 'GET', '/dashboard/summary');
        expect(response.ok()).toBe(true);
        expect(await response.json()).toMatchObject({
            today: { tasks: expect.any(Array), meals: expect.any(Array), events: expect.any(Array) },
            stats: expect.any(Object),
            recentActivity: expect.any(Array),
        });
    });

    test('should fetch analytics spending trends', async ({ page }) => {
        const response = await api(page, 'GET', '/analytics/spending-trends?months=6');
        expect(response.ok()).toBe(true);
        expect(await response.json()).toEqual(expect.any(Array));
    });

    test('should fetch productivity stats', async ({ page }) => {
        const response = await api(page, 'GET', '/analytics/productivity');
        expect(response.ok()).toBe(true);
        expect(await response.json()).toMatchObject({
            byMember: expect.any(Array),
            priorityDistribution: expect.any(Array),
            thisWeek: { total: expect.any(Number), completed: expect.any(Number), completionRate: expect.any(Number) },
        });
    });

    test('should fetch meal insights', async ({ page }) => {
        const response = await api(page, 'GET', '/analytics/meal-insights');
        expect(response.ok()).toBe(true);
        expect(await response.json()).toMatchObject({
            mealTypeDistribution: expect.any(Array),
            topFavorites: expect.any(Array),
            topIngredients: expect.any(Array),
        });
    });

    test('should log an activity and show it in the feed', async ({ page }) => {
        const description = unique('Test User created a task');
        const response = await api(page, 'POST', '/activity-log', {
            data: { user_id: 'test-user', user_name: 'Test User', action_type: 'create', entity_type: 'task', entity_id: '123', description },
        });
        expect(response.status()).toBe(201);

        const feed = await (await api(page, 'GET', '/activity-log')).json();
        expect(feed).toContainEqual(expect.objectContaining({ description }));
    });

    test('should refuse requests without a login', async ({ request }) => {
        for (const path of ['/dashboard/summary', '/analytics/productivity', '/activity-log', '/tasks']) {
            expect((await request.get(`${API_BASE_URL}${path}`)).status(), path).toBe(401);
        }
    });
});

test.describe('Error Handling', () => {
    // In WebKit, requests that pass through a service worker can't be mocked
    test.use({ serviceWorkers: 'block' });

    test('should show an error and keep the form when saving fails', async ({ page }) => {
        const tasks = new TasksPage(page);
        await tasks.goto();
        await page.route('**/api/tasks', route => route.request().method() === 'POST'
            ? route.fulfill({ status: 500, json: { error: 'Internal server error' } })
            : route.fallback());

        await tasks.addTaskButton.click();
        await tasks.taskTitleInput.fill('Unsaved task');
        await tasks.taskAssigneeSelect.selectOption('John Doe');
        await tasks.taskDueDateInput.fill(daysFromNow(1));
        await page.getByRole('dialog').locator('button[type="submit"]').click();

        await expect(page.getByRole('alert')).toContainText(/failed/i);
        await expect(tasks.taskTitleInput).toHaveValue('Unsaved task');
    });
});

test.describe('Performance', () => {
    test('dashboard should load quickly', async ({ page }) => {
        // Once the development server has compiled everything, which the login did
        const start = Date.now();
        await page.reload();
        await expect(page.getByTestId('family-switcher')).toBeVisible();
        expect(Date.now() - start).toBeLessThan(5000);
    });
});

import { test, expect, type Browser, type Page } from '@playwright/test';
import { API_BASE_URL } from '../utils/api-helpers';
import { createTestUser, expectOnPage, login, navigateTo } from '../utils/auth-helpers';
import { daysFromNow, getDialog, submitDialog, unique } from '../utils/ui-helpers';
import { MealsPage } from '../page-objects/MealsPage';
import { ShoppingPage } from '../page-objects/ShoppingPage';
import { TasksPage } from '../page-objects/TasksPage';
import { faker } from '@faker-js/faker';

/**
 * E2E tests for the WebSocket that tells open pages what changed in their family
 */

interface Message {
    type: string;
    payload?: { action?: string };
}

/** Log in, recording every message the page's WebSockets exchange */
async function loginRecording(page: Page, user?: Parameters<typeof login>[1]) {
    const log = { sockets: 0, sent: [] as Message[], received: [] as Message[] };
    page.on('websocket', ws => {
        if (!new URL(ws.url()).pathname.endsWith('/ws')) return; // Vite has one too
        log.sockets++;
        ws.on('framesent', frame => log.sent.push(JSON.parse(String(frame.payload))));
        ws.on('framereceived', frame => log.received.push(JSON.parse(String(frame.payload))));
    });
    await login(page, user);
    await expect.poll(() => log.received.map(message => message.type)).toContain('connected');
    return log;
}

const newPage = async (browser: Browser) => (await browser.newContext()).newPage();

test.describe('WebSocket Connection', () => {
    test('should establish WebSocket connection on page load', async ({ page }) => {
        const log = await loginRecording(page);
        await page.reload();
        await expect.poll(() => log.received.filter(message => message.type === 'connected').length).toBeGreaterThan(1);
    });

    test('should reject a WebSocket without a login', async ({ page }) => {
        await page.goto('/');
        const url = new URL('/ws', API_BASE_URL).href.replace(/^http/, 'ws');
        const messages = await page.evaluate(address => new Promise<string[]>(resolve => {
            const received: string[] = [];
            const ws = new WebSocket(address);
            ws.onmessage = event => received.push(JSON.parse(event.data).type);
            ws.onclose = () => resolve(received);
        }), url);
        expect(messages).not.toContain('connected');
    });

    test('should handle WebSocket reconnection', async ({ page }) => {
        // Drop the first connection from the server's side
        let connections = 0;
        await page.routeWebSocket(/\/ws$/, ws => {
            connections++;
            if (connections === 1) ws.close();
            else ws.connectToServer();
        });
        await login(page);
        await expect.poll(() => connections, { timeout: 10000 }).toBeGreaterThan(1);
    });

    test('should catch up on changes made while disconnected', async ({ page, browser }) => {
        const title = unique('Missed task');
        let connections = 0;
        let drop = () => { };
        let reconnect = () => { };
        const backOnline = new Promise<void>(resolve => { reconnect = resolve; });
        await page.routeWebSocket(/\/ws$/, async ws => {
            connections++;
            if (connections > 1) await backOnline;
            const server = ws.connectToServer();
            drop = () => { server.close(); ws.close(); };
        });
        await login(page);
        await navigateTo(page, 'Tasks');
        await expect.poll(() => connections).toBeGreaterThan(0);

        const before = connections;
        drop();
        await expect.poll(() => connections, { timeout: 10000 }).toBeGreaterThan(before);

        const other = await newPage(browser);
        await login(other);
        const tasks = new TasksPage(other);
        await tasks.goto();
        await tasks.addTask({ title });
        await new TasksPage(page).expectTaskNotVisible(title);

        reconnect();
        await expect(new TasksPage(page).getTask(title)).toBeVisible({ timeout: 10000 });
        await other.context().close();
    });
});

test.describe('Real-time Updates', () => {
    let page1: Page;
    let page2: Page;
    let received: Message[];

    test.beforeEach(async ({ browser }) => {
        page1 = await newPage(browser);
        page2 = await newPage(browser);
        await login(page1);
        ({ received } = await loginRecording(page2));
    });

    test.afterEach(async () => {
        await page1.context().close();
        await page2.context().close();
    });

    test('should broadcast task creation and completion to other pages', async () => {
        const [tasks1, tasks2] = [new TasksPage(page1), new TasksPage(page2)];
        const title = unique('Shared task');
        await tasks1.goto();
        await tasks2.goto();

        await tasks1.addTask({ title });
        await tasks2.expectTaskVisible(title);
        expect(received).toContainEqual(expect.objectContaining({ type: 'task_update', payload: expect.objectContaining({ action: 'created' }) }));

        await tasks1.completeTask(title);
        await tasks2.expectTaskCompleted(title);

        await tasks1.deleteTask(title);
        await tasks2.expectTaskNotVisible(title);
    });

    test('should broadcast shopping list changes', async () => {
        const [shopping1, shopping2] = [new ShoppingPage(page1), new ShoppingPage(page2)];
        const name = unique('Shared item');
        await shopping1.goto();
        await shopping2.goto();

        await shopping1.addItem({ name, quantity: '1' });
        await shopping2.expectItemVisible(name);
        await shopping1.markAsPurchased(name);
        await shopping2.expectItemPurchased(name);
    });

    test('should broadcast meal additions', async () => {
        const [meals1, meals2] = [new MealsPage(page1), new MealsPage(page2)];
        const name = unique('Shared meal');
        await meals1.goto();
        await meals2.goto();

        await meals1.addMeal({ name, type: 'dinner', date: daysFromNow(0) });
        await meals2.expectMealVisible(name);
    });

    test('should broadcast messages', async () => {
        const content = unique('Shared message');
        await navigateTo(page2, 'Messages');
        await navigateTo(page1, 'Messages');

        await page1.locator('main').getByRole('button', { name: /(New|Send) Message/ }).first().click();
        await getDialog(page1).getByLabel('Select message recipient').selectOption({ index: 1 });
        await getDialog(page1).getByLabel('Message content').fill(content);
        await submitDialog(page1);

        await expect(page2.locator('main').getByText(content).first()).toBeVisible();

        // The dashboard shows it too, and opens the conversation
        await navigateTo(page2, 'Dashboard');
        await page2.locator('main').getByRole('button', { name: content }).click();
        await expectOnPage(page2, 'Messages');
        await expect(page2.locator('main').getByText(content)).toBeVisible();
    });

    test('should broadcast activity to all users', async () => {
        const description = unique('Activity');
        const { cookies } = await page1.context().storageState();
        const response = await page1.request.post(`${API_BASE_URL}/activity-log`, {
            headers: { 'X-CSRF-Token': cookies.find(cookie => cookie.name === 'csrfToken')!.value },
            data: { user_id: 'test-user', action_type: 'create', entity_type: 'task', description },
        });
        expect(response.status()).toBe(201);
        await expect.poll(() => received.some(message =>
            message.type === 'activity_log' && JSON.stringify(message).includes(description))).toBe(true);
    });
});

test.describe('Family Isolation', () => {
    test('should not broadcast to other families', async ({ page, browser }) => {
        const outsider = { name: 'Outsider', email: `${faker.string.uuid()}@example.com`, password: 'TestPassword123!' };
        await createTestUser(outsider);
        const other = await newPage(browser);
        const outside = await loginRecording(other, outsider);
        const inside = await loginRecording(page);

        const shopping = new ShoppingPage(page);
        await shopping.goto();
        await shopping.addItem({ name: unique('Private item'), quantity: '1' });
        await expect.poll(() => inside.received.some(message => message.type === 'shopping_update')).toBe(true);

        // A change of its own is the next thing the other family hears of
        const family = new ShoppingPage(other);
        await family.goto();
        await family.addItem({ name: 'Own item', quantity: '1' });
        await expect.poll(() => outside.received.filter(message => message.type === 'shopping_update').length).toBe(1);
        await other.context().close();
    });
});

test.describe('WebSocket Heartbeat', () => {
    test('should maintain connection with heartbeat', async ({ page }) => {
        test.setTimeout(120000);
        const log = await loginRecording(page);
        const count = (messages: Message[], type: string) => messages.filter(message => message.type === type).length;

        // The app pings every 25 seconds
        await expect.poll(() => count(log.sent, 'ping'), { timeout: 70000 }).toBeGreaterThanOrEqual(2);
        await expect.poll(() => count(log.received, 'pong')).toBeGreaterThanOrEqual(2);
        expect(log.sockets).toBeLessThanOrEqual(2); // StrictMode connects twice in development
    });
});

test.describe('Performance and Scalability', () => {
    test('should handle multiple rapid updates', async ({ page, browser }) => {
        const sender = await newPage(browser);
        await login(sender);
        const { received } = await loginRecording(page);
        const tasks = new TasksPage(page);
        await tasks.goto();

        const { cookies } = await sender.context().storageState();
        const title = unique('Rapid');
        await Promise.all([1, 2, 3, 4, 5].map(async i => {
            const response = await sender.request.post(`${API_BASE_URL}/tasks`, {
                headers: { 'X-CSRF-Token': cookies.find(cookie => cookie.name === 'csrfToken')!.value },
                data: { title: `${title} ${i}`, assigned_to: 'Test User', due_date: daysFromNow(1), priority: 'low' },
            });
            expect(response.status()).toBe(201);
        }));

        for (let i = 1; i <= 5; i++) await tasks.expectTaskVisible(`${title} ${i}`);
        expect(received.filter(message => message.type === 'task_update').length).toBeGreaterThanOrEqual(5);
        await sender.context().close();
    });
});

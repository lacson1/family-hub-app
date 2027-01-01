import { expect, request, type Page } from '@playwright/test';
import { API_BASE_URL, apiRequest } from './api-helpers';

export interface TestUser {
    email: string;
    password: string;
    name: string;
}

export const DEFAULT_TEST_USER: TestUser = {
    email: process.env.TEST_USER_EMAIL || 'testuser@example.com',
    password: process.env.TEST_USER_PASSWORD || 'TestPassword123!',
    name: process.env.TEST_USER_NAME || 'Test User',
};

/**
 * Login via UI
 */
export async function login(page: Page, user: TestUser = DEFAULT_TEST_USER) {
    await page.goto('/');

    await page.getByPlaceholder(/email/i).fill(user.email);
    await page.getByPlaceholder(/password/i).fill(user.password);
    await page.getByRole('button', { name: 'Sign In', exact: true }).click();

    await expect(page.getByTestId('family-switcher')).toBeVisible({ timeout: 10000 });
    await page.waitForLoadState('networkidle');
}

/**
 * Open a page from the sidebar, by its label. On small screens the sidebar is behind the menu button.
 */
export async function navigateTo(page: Page, label: string) {
    const menuButton = page.getByRole('button', { name: 'Open menu' });
    if (await menuButton.isVisible()) await menuButton.click();
    await page.locator('aside').getByRole('button', { name: label, exact: true }).click();
    await page.waitForLoadState('networkidle');
}

/**
 * Register a new user via UI
 */
export async function register(page: Page, user: TestUser) {
    await page.goto('/');

    // Click register/sign up link
    await page.getByRole('button', { name: /sign up/i }).click();

    // Fill registration form
    await page.getByPlaceholder(/name/i).fill(user.name);
    await page.getByPlaceholder(/email/i).fill(user.email);
    await page.getByPlaceholder(/password/i).first().fill(user.password);
    await page.getByPlaceholder(/confirm password/i).fill(user.password);

    // Submit
    await page.getByRole('button', { name: /create account/i }).click();

    // Wait for successful registration
    await page.waitForURL('**/*', { timeout: 5000 }).catch(() => { });
    await page.waitForLoadState('networkidle');
}

/**
 * Logout via UI
 */
export async function logout(page: Page) {
    const menuButton = page.getByRole('button', { name: 'Open menu' });
    if (await menuButton.isVisible()) await menuButton.click();
    await page.locator('aside').getByRole('button').last().click();
    await page.getByRole('button', { name: 'Sign Out' }).click();
    await page.getByRole('button', { name: 'Yes, Sign Out' }).click();
}

/**
 * Login via API and save auth state
 */
export async function loginViaAPI(user: TestUser = DEFAULT_TEST_USER) {
    const response = await apiRequest('/auth/login', {
        method: 'POST',
        data: {
            email: user.email,
            password: user.password,
        },
    });

    return response;
}

/**
 * Create a user with a family via API. Returns the family.
 */
export async function createTestUser(user: TestUser = DEFAULT_TEST_USER): Promise<{ id: string }> {
    const api = await request.newContext();
    try {
        const registered = await api.post(`${API_BASE_URL}/auth/register`, { data: { ...user } });
        if (!registered.ok()) throw new Error(`Could not create the test user: ${await registered.text()}`);

        const { cookies } = await api.storageState();
        const family = await api.post(`${API_BASE_URL}/families`, {
            headers: { 'X-CSRF-Token': cookies.find(c => c.name === 'csrfToken')?.value || '' },
            data: { name: 'Test Family' },
        });
        if (!family.ok()) throw new Error(`Could not create the test family: ${await family.text()}`);
        return await family.json();
    } finally {
        await api.dispose();
    }
}

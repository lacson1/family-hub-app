import { Page, expect } from '@playwright/test';

export class AuthPage {
    constructor(private page: Page) { }

    // Locators
    get emailInput() {
        return this.page.getByPlaceholder(/email/i);
    }

    get passwordInput() {
        return this.page.getByPlaceholder(/password/i).first();
    }

    get confirmPasswordInput() {
        return this.page.getByPlaceholder('Confirm your password');
    }

    get nameInput() {
        return this.page.getByPlaceholder(/name/i);
    }

    get signInButton() {
        return this.page.getByRole('button', { name: 'Sign In', exact: true });
    }

    get signUpButton() {
        return this.page.getByRole('button', { name: /sign up/i });
    }

    get createAccountButton() {
        return this.page.getByRole('button', { name: /create account/i });
    }

    get switchToSignInLink() {
        return this.page.getByText(/already have an account/i);
    }

    // Actions
    async goto() {
        await this.page.goto('/');
    }

    async login(email: string, password: string) {
        await this.emailInput.fill(email);
        await this.passwordInput.fill(password);
        await this.signInButton.click();
        await this.page.waitForLoadState('networkidle');
    }

    async register(name: string, email: string, password: string) {
        await this.switchToSignUp();
        await this.nameInput.fill(name);
        await this.emailInput.fill(email);
        await this.passwordInput.fill(password);
        await this.confirmPasswordInput.fill(password);
        await this.createAccountButton.click();
        await this.page.waitForLoadState('networkidle');
    }

    async switchToSignUp() {
        await this.signUpButton.click();
    }

    async switchToSignIn() {
        await this.switchToSignInLink.click();
    }

    // Assertions
    async expectLoginError() {
        await expect(this.page.getByRole('alert')).toContainText(/invalid/i);
    }

    async expectLoggedIn() {
        await expect(this.page.getByTestId('family-switcher')).toBeVisible({ timeout: 10000 });
        await this.page.waitForLoadState('networkidle');
    }

    // Someone without a family is asked to create one first
    async expectFamilySetup() {
        await expect(this.page.getByText('Create Your Family')).toBeVisible({ timeout: 10000 });
    }
}


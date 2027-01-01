import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load test environment variables
dotenv.config({ path: path.resolve(__dirname, '.env.test') });

// Their screenshots come from one browser, so the others don't run them
const VISUAL_TESTS = /.*\.visual\.spec\.ts/;

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
    testDir: './tests',
    // Only run TypeScript test files to avoid executing compiled JS duplicates
    testMatch: /.*\.spec\.ts/,
    /* Run tests in files in parallel */
    fullyParallel: true,
    /* Fail the build on CI if you accidentally left test.only in the source code. */
    forbidOnly: !!process.env.CI,
    /* Retry on CI only */
    retries: process.env.CI ? 2 : 0,
    /* Opt out of parallel tests on CI. */
    workers: process.env.CI ? 1 : undefined,
    /* Reporter to use. See https://playwright.dev/docs/test-reporters */
    reporter: [
        ['html', { outputFolder: 'playwright-report' }],
        ['json', { outputFile: 'playwright-report/results.json' }],
        ['list']
    ],
    /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
    use: {
        /* Base URL to use in actions like `await page.goto('/')`. */
        baseURL: 'http://localhost:5173',
        /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
        trace: 'on-first-retry',
        /* Screenshot on failure */
        screenshot: 'only-on-failure',
        /* Video on failure */
        video: 'retain-on-failure',
        /* Timeout for each action */
        actionTimeout: 10000,
    },

    /* Configure global timeout */
    timeout: 30000,
    expect: {
        timeout: 5000,
        /* Visual regression testing configuration */
        toHaveScreenshot: {
            maxDiffPixels: 100,
            threshold: 0.2,
            animations: 'disabled',
            stylePath: path.resolve(__dirname, './tests/visual/screenshot.css'),
        },
    },

    /* Snapshot path template for organized baseline storage */
    snapshotPathTemplate: '{testDir}/__screenshots__/{testFilePath}/{arg}{ext}',

    /* Configure projects for major browsers */
    projects: [
        {
            name: 'chromium',
            testIgnore: VISUAL_TESTS,
            use: { ...devices['Desktop Chrome'] },
        },

        {
            name: 'firefox',
            testIgnore: VISUAL_TESTS,
            use: {
                ...devices['Desktop Firefox'],
                launchOptions: {
                    firefoxUserPrefs: {
                        // Headless Firefox on Linux reports no mouse, which turns hover styles off. 6 = fine pointer + hover
                        'ui.primaryPointerCapabilities': 6,
                        'ui.allPointerCapabilities': 6,
                    },
                },
            },
        },

        {
            name: 'webkit',
            testIgnore: VISUAL_TESTS,
            use: { ...devices['Desktop Safari'] },
        },

        /* Test against mobile viewports. */
        {
            name: 'Mobile Chrome',
            testIgnore: VISUAL_TESTS,
            use: { ...devices['Pixel 5'] },
        },
        {
            name: 'Mobile Safari',
            testIgnore: VISUAL_TESTS,
            use: { ...devices['iPhone 12'] },
        },

        /* Visual Regression Testing - Chromium only for CI efficiency */
        {
            name: 'vrt-chromium',
            testMatch: VISUAL_TESTS,
            use: {
                ...devices['Desktop Chrome'],
                viewport: { width: 1920, height: 1080 },
                timezoneId: 'UTC',
                // Ensure consistent rendering for visual tests
                deviceScaleFactor: 1,
                hasTouch: false,
                isMobile: false,
            },
        },
    ],

    /* Global setup and teardown */
    globalSetup: path.resolve(__dirname, './tests/global-setup.ts'),
    globalTeardown: path.resolve(__dirname, './tests/global-teardown.ts'),

    /* Run your local dev server before starting the tests */
    webServer: {
        command: 'npm run dev',
        url: 'http://localhost:5173',
        reuseExistingServer: !process.env.CI,
        timeout: 120000,
    },
});


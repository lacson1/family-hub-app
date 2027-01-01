import { test as base, expect, Page } from '@playwright/test';
import { readFileSync } from 'fs';
import { createServer } from 'http';
import type { AddressInfo } from 'net';

const SERVICE_WORKER = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');

/** A site with the app's service worker, where a test can deploy a new version or go offline */
class Site {
    version = 1;
    /** Assets to treat as missing, which hosts with a page fallback answer with the page */
    missingAssets = false;
    url = '';
    private server = createServer((req, res) => {
        const send = (type: string, body: string) => res.writeHead(200, { 'Content-Type': type }).end(body);
        if (req.url === '/sw.js') {
            send('text/javascript', SERVICE_WORKER);
        } else if (req.url === '/manifest.json') {
            send('application/json', '{}');
        } else if (req.url === `/assets/app-${this.version}.js` && !this.missingAssets) {
            send('text/javascript', `document.body.append('version ${this.version}')`);
        } else {
            send('text/html', `<body><script src="/assets/app-${this.version}.js"></script></body>`);
        }
    });

    async start() {
        await new Promise<void>(resolve => this.server.listen(0, 'localhost', resolve));
        this.url = `http://localhost:${(this.server.address() as AddressInfo).port}/`;
    }

    async stop() {
        if (!this.server.listening) return;
        const closed = new Promise(resolve => this.server.close(resolve));
        this.server.closeAllConnections();
        await closed;
    }
}

const test = base.extend<{ site: Site }>({
    // eslint-disable-next-line no-empty-pattern
    site: async ({}, provide) => {
        const site = new Site();
        await site.start();
        await provide(site);
        await site.stop();
    },
});

/** Opens the site and waits until the service worker handles its requests */
async function openWithServiceWorker(page: Page, site: Site) {
    await page.goto(site.url);
    await page.evaluate(async () => {
        const controlled = new Promise(resolve =>
            navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
        await navigator.serviceWorker.register('/sw.js');
        if (!navigator.serviceWorker.controller) await controlled;
    });
    await page.reload();
}

const savedPaths = (page: Page) => page.evaluate(async () => {
    const paths: string[] = [];
    for (const name of await caches.keys()) {
        for (const request of await (await caches.open(name)).keys()) paths.push(new URL(request.url).pathname);
    }
    return paths;
});

test.describe('Service Worker', () => {
    test('should show a new version on the first load after a deploy', async ({ page, site }) => {
        await openWithServiceWorker(page, site);
        await expect(page.locator('body')).toHaveText('version 1');

        site.version = 2;
        await page.reload();
        await expect(page.locator('body')).toHaveText('version 2');
    });

    test('should open the latest version offline', async ({ page, site }) => {
        await openWithServiceWorker(page, site);
        site.version = 2;
        await page.reload();
        await expect(page.locator('body')).toHaveText('version 2');
        await expect.poll(() => savedPaths(page)).toContain('/assets/app-2.js');

        await site.stop();
        await page.reload();
        await expect(page.locator('body')).toHaveText('version 2');
    });

    test('should not save the page in place of a missing file', async ({ page, site }) => {
        site.missingAssets = true;
        await openWithServiceWorker(page, site);
        await expect(page.locator('body')).toHaveText('');

        site.missingAssets = false;
        await page.reload();
        await expect(page.locator('body')).toHaveText('version 1');
    });

    test('should remove what the previous service worker saved', async ({ page, site }) => {
        await page.goto(site.url);
        await page.evaluate(async () => {
            await (await caches.open('family-hub-v1')).put('/', new Response('old version'));
        });
        await openWithServiceWorker(page, site);

        await expect(page.locator('body')).toHaveText('version 1');
        expect(await page.evaluate(() => caches.keys())).toEqual(['family-hub-v2']);
    });
});

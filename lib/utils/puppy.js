/* eslint-disable no-await-in-loop */
// The agent replaces puppeteer.launch before loading this module. Keep that
// boundary: the agent owns browser executable, isolation, networking and lifetime.
const puppeteer = require('puppeteer');
const diagnostics = require('./feed-diagnostics');

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function remaining(deadline) {
    const ms = deadline - Date.now();
    if (ms <= 0) {
        throw diagnostics.failure('browser_timeout');
    }
    return ms;
}

class WebScraper {
    constructor(options = {}) {
        this.maxRetries = Math.max(1, options.maxRetries || 2);
        this.timeout = Math.max(1, options.timeout || 30000);
        this.maxPages = Math.max(1, options.maxPages || 5);
        this.browser = null;
        this.launching = null;
        this.active = 0;
        this.waiting = [];
        this.isClosing = false;
    }

    getBrowser(deadline) {
        if (this.isClosing) {
            throw diagnostics.failure('browser_unavailable');
        }
        if (this.browser?.isConnected()) {
            return this.browser;
        }
        // Share the launch, never the active page. Launching five empty tabs
        // eagerly for every request wastes most of a cold node's browser budget.
        if (!this.launching) {
            this.launching = puppeteer
                .launch({
                    headless: true,
                    timeout: remaining(deadline),
                    defaultViewport: { width: 1920, height: 1080 },
                    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-extensions'],
                })
                .then((browser) => {
                    this.browser = browser;
                    return browser;
                })
                .finally(() => {
                    this.launching = null;
                });
        }
        return this.launching;
    }

    async acquire(deadline) {
        if (this.isClosing) {
            throw diagnostics.failure('browser_unavailable');
        }
        if (this.active < this.maxPages) {
            this.active++;
            return;
        }
        const ms = remaining(deadline);
        await new Promise((resolve, reject) => {
            const waiter = { resolve, reject };
            waiter.timer = setTimeout(() => {
                this.waiting.splice(this.waiting.indexOf(waiter), 1);
                reject(diagnostics.failure('browser_timeout'));
            }, ms);
            this.waiting.push(waiter);
        });
    }

    release() {
        const waiter = this.waiting.shift();
        if (waiter) {
            clearTimeout(waiter.timer);
            waiter.resolve();
        } else {
            this.active--;
        }
    }

    async navigate(url, selector, deadline, waitForLink) {
        diagnostics.mark('browser_start', { browser: true });
        await this.acquire(deadline);
        let page;
        let started;
        let listFailure;
        try {
            const browser = await this.getBrowser(deadline);
            page = await browser.newPage();
            // Same-origin list APIs can reject an otherwise successful document.
            // Never copy response URLs, request data, or response bodies to logs.
            page.on('response', (res) => {
                if (!['xhr', 'fetch'].includes(res.request().resourceType()) || ![401, 403, 412, 429, 451].includes(res.status())) {
                    return;
                }
                if (res.url().startsWith(new URL(url).origin + '/')) {
                    listFailure = res.status();
                }
            });
            await page.setRequestInterception(true);
            page.on('request', (request) => {
                // Lists may load over XHR or fetch. Suppress only heavy media.
                const action = ['image', 'media'].includes(request.resourceType()) ? request.abort() : request.continue();
                // Late resource requests may race page.close().
                action.catch(() => {});
            });
            started = Date.now();
            diagnostics.mark('navigate');
            const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: remaining(deadline) });
            const status = response?.status();
            diagnostics.mark('navigate', { status, navigationMs: Date.now() - started });
            if (!status) {
                throw diagnostics.failure('network');
            }
            if (status >= 400) {
                throw diagnostics.failure([401, 403, 412, 429, 451].includes(status) ? 'site_rejected' : 'rsshub_http');
            }
            if (selector) {
                diagnostics.mark('list');
                diagnostics.checkTitle(await page.title());
                try {
                    const options = { timeout: Math.min(8000, remaining(deadline)) };
                    // Some lists render empty anchors first and populate their
                    // href/title later. Ignore placeholders and navigation JS.
                    const handle = waitForLink
                        ? await page.waitForFunction(
                              (css) =>
                                  Array.from(document.querySelectorAll(css)).some((link) => {
                                      const raw = link.getAttribute('href')?.trim();
                                      return raw && !raw.startsWith('#') && ['http:', 'https:'].includes(link.protocol) && (link.title.trim() || link.textContent.trim());
                                  }),
                              options,
                              selector
                          )
                        : await page.waitForSelector(selector, options);
                    await handle?.dispose();
                } catch (error) {
                    if (error.name === 'TimeoutError' && deadline > Date.now()) {
                        diagnostics.checkTitle(await page.title());
                        if (listFailure) {
                            diagnostics.mark('list', { items: 0, status: listFailure });
                            throw diagnostics.failure('site_rejected');
                        }
                        diagnostics.mark('list', { items: 0 });
                        throw diagnostics.failure('empty_list');
                    }
                    throw error;
                }
            } else {
                // Compatibility for callers without a known list selector.
                await delay(Math.min(2000, remaining(deadline)));
            }
            remaining(deadline);
            const html = await page.content();
            const title = await page.title();
            return { html, title };
        } catch (error) {
            if (error.feedFailure) {
                throw error;
            }
            if (error.name === 'TimeoutError') {
                throw diagnostics.failure('browser_timeout');
            }
            if (error.message === 'BROWSER_NOT_ASSIGNED' || error.message === 'BROWSER_CAPACITY_EXHAUSTED') {
                throw diagnostics.failure(error.message === 'BROWSER_NOT_ASSIGNED' ? 'browser_mismatch' : 'browser_capacity');
            }
            if (error.message?.includes('net::ERR_NAME_NOT_RESOLVED')) {
                throw diagnostics.failure('dns_failure');
            }
            if (error.message?.includes('net::ERR_CERT_')) {
                throw diagnostics.failure('tls_failure');
            }
            if (!started) {
                throw diagnostics.failure('browser_unavailable');
            }
            if (error.code === 'ECONNRESET' || error.message?.includes('net::ERR_CONNECTION_RESET')) {
                throw diagnostics.failure('upstream_reset');
            }
            if (error.message?.includes('net::ERR_')) {
                throw diagnostics.failure('network');
            }
            throw diagnostics.failure('route_error');
        } finally {
            // Do not leak tabs across jobs or return a closed page to another channel.
            await page?.close().catch(() => {});
            this.release();
        }
    }

    async scrapeUrl(url, { selector, waitForLink = false } = {}) {
        if (!['http:', 'https:'].includes(new URL(url).protocol)) {
            throw diagnostics.failure('route_error');
        }
        const deadline = Date.now() + this.timeout;
        for (let attempts = 1; ; attempts++) {
            try {
                const { html, title } = await this.navigate(url, selector, deadline, waitForLink);
                return { success: true, url, title, html, contentLength: html.length, extractedAt: new Date().toISOString(), attempts };
            } catch (error) {
                // Do not retry refusals, empty lists or changed selectors.
                if (attempts >= this.maxRetries || !['upstream_reset', 'network'].includes(error.feedFailure) || deadline - Date.now() < 1500) {
                    throw error;
                }
                await delay(250);
            }
        }
    }

    async close() {
        this.isClosing = true;
        for (const waiter of this.waiting.splice(0)) {
            clearTimeout(waiter.timer);
            waiter.reject(diagnostics.failure('browser_unavailable'));
        }
        try {
            await this.launching?.catch(() => {});
            await this.browser?.close().catch(() => {});
        } finally {
            this.browser = null;
            this.isClosing = false;
        }
    }

    getStatus() {
        return { browserConnected: this.browser?.isConnected() || false, availablePages: this.maxPages - this.active, isClosing: this.isClosing };
    }
}

let instance;
module.exports = {
    WebScraper,
    getInstance: (options) => {
        if (!instance) {
            instance = new WebScraper(options);
        }
        return instance;
    },
    closeInstance: async () => {
        const current = instance;
        instance = null;
        await current?.close();
    },
    default: WebScraper,
};

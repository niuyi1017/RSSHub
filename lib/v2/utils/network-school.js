const { load } = require('cheerio');
const got = require('@/utils/got');
const diagnostics = require('@/utils/feed-diagnostics');

// The scheduler owns retries. A single slow list must leave time for a second
// node, and a slow detail must not start another full batch of requests.
async function document(url, origin, https, deadline, list) {
    const budget = deadline - Date.now();
    if (budget <= 0) {
        throw diagnostics.failure('timeout');
    }
    const options = {
        retry: 0,
        timeout: { lookup: 3000, connect: 4000, secureConnect: 5000, response: list ? 9000 : 5000, request: Math.min(budget, list ? 11000 : 6000) },
        https,
        hooks: {
            beforeRedirect: [
                (options) => {
                    if (options.url.origin !== origin || options.url.username || options.url.password) {
                        throw diagnostics.failure('route_error');
                    }
                },
            ],
        },
    };
    const start = Date.now();
    let response;
    try {
        response = await got(url, options);
    } finally {
        if (list) {
            diagnostics.mark('navigate', { status: response?.statusCode, navigationMs: Date.now() - start });
        }
    }
    const $ = load(response.data);
    // Some portals return an access page with HTTP 200.
    if (/访问受限|访问被拒|安全验证|安全检查|人机验证|访问异常|请完成验证|access denied|just a moment|request rejected/i.test($('title').text()) || $('form input[type=password]').length) {
        throw diagnostics.failure('site_rejected');
    }
    return $;
}

function readDate(value) {
    const date = value.match(/(20\d{2})[-./年]\s*(\d{1,2})[-./月]\s*(\d{1,2})/);
    if (!date) {
        return;
    }
    const [, year, month, day] = date.map(Number);
    const midnight = new Date(Date.UTC(year, month - 1, day));
    if (midnight.getUTCMonth() === month - 1 && midnight.getUTCDate() === day) {
        return new Date(midnight.getTime() - 8 * 3600000);
    }
}

function entries($, url, cfg) {
    // Limit the fallback to dated VSB notices on the requested column.
    let rows = $(cfg.rows);
    const fallback = !rows.length && cfg.vsbHeading && $('title').text().includes(cfg.vsbHeading);
    if (fallback) {
        rows = $('li:has(a[href*="info/"])');
    }
    const items = new Map();
    for (const element of rows.toArray()) {
        const row = $(element);
        const a = row.find('a[href]').first();
        const href = a.attr('href')?.trim();
        if (!href || href.startsWith('#')) {
            continue;
        }
        let target;
        try {
            target = new URL(href, url);
        } catch {
            continue;
        }
        if (!['https:', 'http:'].includes(target.protocol) || target.username || target.password) {
            continue;
        }
        target.hash = '';
        if (target.host === url.host) {
            target.protocol = url.protocol;
        }
        const title = (a.attr('title') || (cfg.title && a.find(cfg.title).text()) || a.text()).trim();
        const pubDate = readDate(row.find(cfg.date).first().text()) || readDate(row.clone().find('a').remove().end().text());
        if (!title || target.href === url.href || items.has(target.href) || (fallback && (!pubDate || target.origin !== url.origin || !/^\/info\/\d+\/\d+\.htm$/.test(target.pathname)))) {
            continue;
        }
        items.set(target.href, { title, link: target.href, ...(pubDate ? { pubDate } : {}) });
        if (items.size === cfg.limit) {
            break;
        }
    }
    return Array.from(items.values());
}

function description($, cfg) {
    const body = $(cfg.content).first();
    const attachments = $('ul[style*="list-style-type:none"] a[href], ul[style*="list-style-type: none"] a[href], .attach a[href], .attachment a[href]');
    const extra = attachments
        .filter((_, a) => !body.has(a).length)
        .map((_, a) => $.html(a))
        .get();
    if (!body.text().trim() && !body.find('img, a[href], object, iframe').length && !extra.length) {
        throw diagnostics.failure('route_error');
    }
    return [(body.html() || '').trim(), ...extra].join('\n');
}

module.exports = (cfg) => async (ctx) => {
    const type = ctx.params?.type ?? ctx.request?.params?.type;
    if (!type || !/^[\w-]+$/.test(type)) {
        throw diagnostics.failure('route_error');
    }
    const url = new URL(cfg.path(type), cfg.origin);
    const deadline = Date.now() + 18000;
    const https = { rejectUnauthorized: true, ...cfg.trust?.() };
    diagnostics.mark('navigate', { browser: false });
    const $ = await document(url.href, cfg.origin, https, deadline, true);
    const list = entries($, url, cfg);
    diagnostics.mark('list', { items: list.length });
    if (!list.length) {
        throw diagnostics.failure('empty_list');
    }

    // Only cache successful article bodies. An error must never turn into a
    // permanent title-only cache hit. Never follow off-site links in the worker.
    let cursor = 0;
    async function consume() {
        while (cursor < list.length) {
            const item = list[cursor++];
            const target = new URL(item.link);
            if (target.origin !== cfg.origin || !/\.html?$/i.test(target.pathname)) {
                item.description = item.title;
                continue;
            }
            try {
                // eslint-disable-next-line no-await-in-loop
                item.description = await ctx.cache.tryGet('school:details-v2:' + item.link, async () => {
                    const page = await document(item.link, cfg.origin, https, deadline, false);
                    return description(page, cfg);
                });
            } catch (error) {
                cursor = list.length;
                throw error;
            }
        }
    }
    await Promise.all(Array.from({ length: Math.min(3, list.length) }, consume));
    const title = cfg.school + ' - ' + ($(cfg.column).first().text().trim() || cfg.section);
    ctx.state.data = { title, description: title, link: url.href, item: list };
};

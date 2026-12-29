const got = require('@/utils/got');
const cheerio = require('cheerio');
const timezone = require('@/utils/timezone');
const { parseDate } = require('@/utils/parse-date');
const compactTables = require('@/utils/compact-tables');
const diagnostics = require('@/utils/feed-diagnostics');

const host = 'https://yjszs.cqmu.edu.cn';
const sections = new Map([
    ['index-tzgg', ['index/tzgg', '通知公告']],
    ['index-zsdt', ['index/zsdt', '招生动态']],
    ['index-zsjz', ['index/zsjz', '招生简章']],
    ['index-xxgk', ['index/xxgk', '信息公开']],
    ['ssszs-tzs', ['ssszs/tzs', '统招生（归档）']],
]);

function links($, selector, pageUrl) {
    const entries = new Map();
    for (const a of $(selector).toArray()) {
        const href = $(a).attr('href')?.trim();
        if (!href || href.startsWith('#')) {
            continue;
        }
        let url;
        try {
            url = new URL(href, pageUrl);
        } catch {
            continue;
        }
        if (url.protocol !== 'https:' && url.protocol !== 'http:') {
            continue;
        }
        url.hash = '';
        const title = ($(a).attr('title') || $(a).text()).trim().replace(/^\d{2}-\d{2}\s*/, '');
        if (title && !entries.has(url.href)) {
            entries.set(url.href, { title, link: url.href });
        }
    }
    return Array.from(entries.values());
}

async function detail(entry) {
    const result = await got(entry.link);
    const $ = cheerio.load(result.data);
    diagnostics.checkTitle($('title').first().text());
    const description = compactTables($('#vsb_content'));
    if (!description) {
        throw diagnostics.failure('route_error');
    }
    const date = $('form[name="_newscontent_fromname"] h3 span')
        .first()
        .text()
        .match(/\d{4}-\d{2}-\d{2}/)?.[0];
    return { ...entry, ...(date ? { pubDate: timezone(parseDate(date), 8) } : {}), description };
}

module.exports = async (ctx) => {
    // Both index and deployed aliases such as tzgg-75 historically aggregate all
    // four active columns. The archive /ssszs/tzs.htm only contains old news.
    const section = sections.get(ctx.params?.type || ctx.request.params?.type);
    const [path, typeName] = section || ['index', '研究生招生网'];
    const pageUrl = host + '/' + path + '.htm';
    diagnostics.mark('navigate', { browser: false });
    const response = await got(pageUrl);
    const $ = cheerio.load(response.data);
    diagnostics.checkTitle($('title').first().text());
    const entries = links($, section ? '.n_listxx1 li a' : '.vsb-space .box_ele ul li a, .vsb-space .seven_list ul li a', pageUrl);
    diagnostics.mark('list', { status: response.statusCode, items: entries.length });

    const items = [];
    let cursor = 0;
    async function consume() {
        while (cursor < entries.length) {
            const index = cursor++;
            const entry = entries[index];
            if (new URL(entry.link).origin === host && /\.htm(l)?$/i.test(new URL(entry.link).pathname)) {
                try {
                    // A distinct detail namespace also protects direct RSSHub processes
                    // that may still have the uncompressed HTML in their shared cache.
                    // Bound concurrent requests for large public tables.
                    // eslint-disable-next-line no-await-in-loop
                    items[index] = await ctx.cache.tryGet('cqmu:table-v2:' + entry.link, () => detail(entry));
                    continue;
                } catch {
                    // Keep the original URL visible. Do not cache a transient failure.
                    ctx.set('Cache-Control', 'no-cache');
                }
            }
            items[index] = { ...entry, description: entry.title };
        }
    }
    await Promise.all(Array.from({ length: Math.min(5, entries.length) }, consume));

    ctx.state.data = {
        title: '重庆医科大学研究生招生网 - ' + typeName,
        link: pageUrl,
        description: '重庆医科大学研究生招生网 - ' + typeName,
        item: items,
    };
};

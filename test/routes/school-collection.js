const cheerio = require('cheerio');
const got = require('@/utils/got');
const compactTables = require('@/utils/compact-tables');
const diagnostics = require('@/utils/feed-diagnostics');
const cqmu = require('@/v2/cqmu/yjszs');
const cueb = require('@/v2/cueb/yjs');
const puppeteer = require('puppeteer');
const { WebScraper } = require('@/utils/puppy');

jest.mock('@/utils/got', () => jest.fn());
jest.mock('puppeteer', () => ({ launch: jest.fn() }));

function context(type) {
    const headers = {};
    const saved = new Map();
    return {
        headers,
        saved,
        params: { type },
        state: {},
        set: (k, v) => {
            headers[k] = v;
        },
        cache: {
            tryGet: async (k, fn) => {
                if (!saved.has(k)) {
                    saved.set(k, await fn());
                }
                return saved.get(k);
            },
        },
    };
}

beforeEach(() => {
    jest.resetAllMocks();
});

test('large table retains content, span counts, hidden cells, images and attachments', () => {
    const row = '<tr><td rowspan="3" style="border-color: red; width: 25px; font-size:11px; vertical-align:top; padding: 8px">名单</td><td colspan="2" style="display:none;color:green">标记</td></tr>';
    const $ = cheerio.load('<section><a href="/doc.pdf">附件</a><img width="200" src="/image.jpg"><table><tr><th>表头</th></tr>' + row.repeat(1200) + '</table></section>');
    const original = $('section').html();
    const text = $('section').text();
    const reduced = compactTables($('section'));
    const output = cheerio.load(reduced);
    expect(Buffer.byteLength(reduced)).toBeLessThan(Buffer.byteLength(original));
    expect(output('body').text()).toBe(text);
    expect(output('td[rowspan=3]')).toHaveLength(1200);
    expect(output('td[colspan=2][style="display:none;color:green"]')).toHaveLength(1200);
    expect(output('th').text()).toBe('表头');
    expect(output('img').attr('width')).toBe('200');
    expect(output('img').attr('src')).toBe('/image.jpg');
    expect(output('a').attr('href')).toBe('/doc.pdf');
});

test('CQMU legacy aggregate deduplicates entries and compacts each detail before caching', async () => {
    const ctx = context('tzgg-75');
    const table = '<table>' + '<tr><td style="width: 20px; border-width: 1px">数据</td></tr>'.repeat(2500) + '</table>';
    got.mockResolvedValueOnce({ data: '<div class="vsb-space"><div class="box_ele"><ul><li><a href="info/1102/1.htm">第一条</a><a href="/info/1102/1.htm#list">重复</a></li></ul></div></div>' });
    got.mockResolvedValueOnce({ data: '<div id="vsb_content">' + table + '</div>' });
    await cqmu(ctx);
    expect(got).toHaveBeenNthCalledWith(1, 'https://yjszs.cqmu.edu.cn/index.htm');
    expect(got).toHaveBeenCalledTimes(2);
    expect(ctx.state.data.item).toHaveLength(1);
    expect(Array.from(ctx.saved.keys())[0]).toMatch(/^cqmu:table-v2:/);
    expect(Array.from(ctx.saved.values())[0].description).not.toContain('border-width');
});

test('explicit CQMU section and migrated CUEB list use the correct sources and detail selectors', async () => {
    const ctx = context('index-zsdt');
    got.mockResolvedValueOnce({ data: '<ul class="n_listxx1"><li><a href="../info/1102/1.htm">招生动态</a></li></ul>' }).mockResolvedValueOnce({ data: '<div id="vsb_content">公告</div>' });
    await cqmu(ctx);
    expect(ctx.state.data.link).toBe('https://yjszs.cqmu.edu.cn/index/zsdt.htm');
    expect(ctx.state.data.item[0].description).toBe('公告');
    const c = context('zsks-zsdt');
    got.mockResolvedValueOnce({ data: '<div class="page-list46"><ul class="block-list"><li><span class="gpArticleDate">2026-12-25</span><a href="../post.htm">新地址</a></li></ul></div>' });
    got.mockResolvedValueOnce({ data: '<div class="gp-article">招生正文</div>' });
    await diagnostics.observe(c, () => cueb(c));
    expect(c.headers['X-RSS-Browser']).toBe('0');
    expect(c.state.data.link).toBe('https://yjs.cueb.edu.cn/zsgz/zsdtnew/index.htm');
    expect(c.state.data.item[0]).toMatchObject({ title: '新地址', link: 'https://yjs.cueb.edu.cn/zsgz/post.htm', description: '招生正文' });
});

function fakePage(status) {
    return {
        setRequestInterception: jest.fn(),
        on: jest.fn(),
        goto: jest.fn().mockResolvedValue({ status: () => status }),
        waitForSelector: jest.fn().mockResolvedValue({ dispose: jest.fn() }),
        content: jest.fn().mockResolvedValue('<ul></ul>'),
        title: jest.fn().mockResolvedValue('列表'),
        close: jest.fn().mockResolvedValue(undefined),
    };
}

test('concurrent jobs have isolated status, wait for the real list, close both tabs and never retry site denial', async () => {
    const ok = fakePage(200);
    const denied = fakePage(412);
    const browser = { isConnected: () => true, newPage: jest.fn().mockResolvedValueOnce(ok).mockResolvedValueOnce(denied), close: jest.fn().mockResolvedValue(undefined) };
    puppeteer.launch.mockResolvedValue(browser);
    const scraper = new WebScraper();
    const run = async () => {
        const c = context();
        await diagnostics.observe(c, async () => {
            try {
                await scraper.scrapeUrl('https://example.org/news', { selector: 'ul li' });
            } catch (error) {
                diagnostics.failed(error);
            }
        });
        return c.headers;
    };
    const [a, b] = await Promise.all([run(), run()]);
    expect(puppeteer.launch).toHaveBeenCalledTimes(1);
    expect(ok.waitForSelector).toHaveBeenCalledWith('ul li', expect.objectContaining({ timeout: expect.any(Number) }));
    expect(a).toMatchObject({ 'X-RSS-Source-Status': '200', 'X-RSS-Browser': '1' });
    expect(a['X-RSS-Error']).toBeUndefined();
    expect(b).toMatchObject({ 'X-RSS-Source-Status': '412', 'X-RSS-Error': 'site_rejected' });
    expect(denied.goto).toHaveBeenCalledTimes(1);
    expect(denied.waitForSelector).not.toHaveBeenCalled();
    expect(denied.close).toHaveBeenCalledTimes(1);
    expect(ok.close).toHaveBeenCalledTimes(1);
    await scraper.close();
});

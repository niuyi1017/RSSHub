const diagnostics = require('@/utils/feed-diagnostics');
const { createRoute } = require('@/v2/utils/news-list-template');
const puppy = require('@/utils/puppy');
const puppeteer = require('puppeteer');
const got = require('@/utils/got');

jest.mock('puppeteer', () => ({ launch: jest.fn() }));
jest.mock('@/utils/got', () => jest.fn());

const notice = '<a title="招生简章" href="/info/21.htm">招生简章</a>';
const dated = '<span>2026-09-10</span>';
const routes = [
    ['gszy/yjsc', '11', '<div class="main_er_right"><ul class="list_news_ul"><li class="list_news_li"><a href="/info/21.htm"><h3>招生简章</h3>' + dated + '</a></li></ul></div>'],
    ['bfa/yanjiusheng', 'zsgz-zstz', '<div class="fy-list"><ul><li>' + notice + dated + '</li></ul></div>'],
    ['cqupt/yjs', 'zsxx-sszs', '<div class="container"><ul><li><a href="/menu">栏目导航</a></li><li>' + notice + '<span class="time">2026-09-10</span></li></ul></div>'],
    ['nwnu/yjsy', '2713', '<div id="AjaxList"><ul><li class="a-list">' + notice + '<span class="pdate">2026-09-10</span></li></ul></div>'],
    ['swupl/yjsy', 'zsgl-qrzssszlxx', '<div class="admission"><ul><li>' + notice + '<div class="time"><span>2026.09</span><em>10</em></div></li></ul></div>'],
    ['njnu/yjszs', 'sszs', '<div class="sy-con"><ul><li>' + notice + '<i>2026-09-10</i></li></ul></div>'],
    ['bupt/yzb', undefined, '<div class="home2"><div class="h2-b"><div class="tab1"><ul class="tab"><li>' + notice + '<div class="date"><p>2026.09</p><span>10</span></div></li></ul></div></div></div>'],
    ['lzjtu/yjsc', 'zsgo-ggtz', '<div class="list_information"><ul class="information"><li>' + notice + '<h5>2026-09-10</h5></li></ul></div>'],
    ['yzu/yjszs', 'tzgg-tzgg', '<ul class="newsList"><li>' + notice + dated + '</li></ul>'],
    ['swun/yjsglxt', 'zsgz-zsdt', '<div class="wslb"><ul><li>' + notice + '<div class="lbt"><p>10 / 2026-09</p></div></li></ul></div>'],
];

function context(type) {
    const headers = {};
    return { params: { type }, state: {}, headers, set: (k, v) => (headers[k] = v), cache: { tryGet: (key, fn) => fn() } };
}

async function run(ctx, fn) {
    await diagnostics.observe(ctx, async () => {
        try {
            await fn(ctx);
        } catch (error) {
            diagnostics.failed(error);
        }
    });
    return ctx.headers;
}

afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
});

test.each(routes)('%s waits for links, ignores placeholder rows and deduplicates', async (file, type, fragment) => {
    const html = fragment.replace('<li', '<li><a href="#">占位</a></li><li><a>缺少链接</a></li><li') + fragment;
    const scrapeUrl = jest.fn().mockResolvedValue({ html });
    jest.spyOn(puppy, 'getInstance').mockReturnValue({ scrapeUrl });
    const ctx = context(type);
    const handler = require('../../lib/v2/' + file);
    await run(ctx, handler);
    expect(ctx.headers).toMatchObject({ 'X-RSS-Items': '1', 'X-RSS-Browser': '1' });
    expect(ctx.state.data.item).toHaveLength(1);
    expect(ctx.state.data.item[0]).toMatchObject({ title: '招生简章', link: expect.stringMatching(/^https:.*\/info\/21\.htm$/), pubDate: expect.any(Date) });
    expect(scrapeUrl).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ waitForLink: true }));
});

test.each([
    [{ code: 'ENOTFOUND' }, 'dns_failure'],
    [{ code: 'ETIMEDOUT', event: 'lookup' }, 'dns_failure'],
    [{ code: 'ETIMEDOUT', event: 'response' }, 'timeout'],
    [{ cause: { code: 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' } }, 'tls_failure'],
    [{ message: 'socket hang up' }, 'upstream_reset'],
    [{ response: { statusCode: 412 } }, 'site_rejected'],
])('classifies errors without sending raw values %j', async (err, code) => {
    const headers = await run(context(), () => Promise.reject(err));
    expect(headers['X-RSS-Error']).toBe(code);
});

test('rejects a 200 access notice and never treats a menu as a valid item', async () => {
    const handler = createRoute({ host: 'https://example.org', listSelector: 'li' });
    got.mockResolvedValueOnce({ data: '<title>安全验证</title><li>' + notice + '</li>' });
    expect((await run(context('a'), handler))['X-RSS-Error']).toBe('site_rejected');
    got.mockResolvedValueOnce({ data: '<li><a href="javascript:void(0)">链接</a></li>' });
    expect((await run(context('a'), handler))['X-RSS-Error']).toBe('empty_list');
});

test('a same-origin XHR refusal without an article is distinct from an empty list', async () => {
    const page = {
        setRequestInterception: jest.fn(),
        on: (evt, listen) => {
            if (evt === 'response') {
                listen({ request: () => ({ resourceType: () => 'xhr' }), url: () => 'https://example.org/list?key=hidden', status: () => 403 });
            }
        },
        goto: jest.fn().mockResolvedValue({ status: () => 200 }),
        title: jest.fn().mockResolvedValue('招生'),
        waitForFunction: jest.fn().mockRejectedValue(Object.assign(Error(), { name: 'TimeoutError' })),
        close: jest.fn().mockResolvedValue(undefined),
    };
    puppeteer.launch.mockResolvedValue({ newPage: jest.fn().mockResolvedValue(page), close: jest.fn().mockResolvedValue(undefined) });
    const scraper = new puppy.WebScraper();
    const headers = await run(context(), () => scraper.scrapeUrl('https://example.org/', { selector: 'li a[href]', waitForLink: true }));
    expect(headers).toMatchObject({ 'X-RSS-Error': 'site_rejected', 'X-RSS-Source-Status': '403', 'X-RSS-Items': '0' });
    expect(JSON.stringify(headers)).not.toContain('hidden');
    await scraper.close();
});

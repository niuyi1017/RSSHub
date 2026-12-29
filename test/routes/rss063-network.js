const got = require('@/utils/got');
const bjtu = require('@/v2/bjtu/yzb');
const xpu = require('@/v2/xpu/yzw');
const whsu = require('@/v2/whsu/yjsy');
const hlju = require('@/v2/hlju/yjsy');
const utibet = require('@/v2/utibet/yjszs');

jest.mock('@/utils/got', () => jest.fn());

function context(type) {
    const cache = new Map();
    return {
        params: { type },
        state: {},
        saved: cache,
        cache: {
            tryGet: async (key, fn) => {
                if (!cache.has(key)) {
                    cache.set(key, await fn());
                }
                return cache.get(key);
            },
        },
    };
}

const article = (data) => ({ statusCode: 200, data });
const detail = article('<div id="vsb_content"><p>完整招生正文</p></div><ul style="list-style-type:none;"><li><a href="/abc.pdf">附件</a></li></ul>');
const notice = '<a title="公告标题" href="../info/1001/55.htm">简略标题</a><span>2026-09-11</span>';

beforeEach(() => {
    jest.resetAllMocks();
});

test.each([
    [whsu, 'zsxx-zsxx', 'https://yjsy.whsu.edu.cn/zsgz/zsdt.htm', '<ul class="titleList">'],
    [xpu, 'tzgg1', 'https://yzw.xpu.edu.cn/index/zsdt.htm', '<ul class="ss">'],
    [hlju, 'zsgz-sszs', 'https://yjsy.hlju.edu.cn/zsgz/sszs.htm', '<div class="news_nr_lb"><ul>'],
])('legacy subscription %# uses the correct current column and caches validated details', async (route, type, url, list) => {
    const ctx = context(type);
    const page = article(list + '<li>' + notice + '</li><li>' + notice + '</li><li><a href="#">翻页</a></li><li><a>广告</a></li></ul>');
    got.mockResolvedValueOnce(page).mockResolvedValueOnce(detail).mockResolvedValueOnce(page);
    await route(ctx);
    expect(got).toHaveBeenNthCalledWith(1, url, expect.objectContaining({ retry: 0, https: { rejectUnauthorized: true } }));
    const rows = ctx.state.data.item;
    expect(rows).toHaveLength(1);
    expect(rows[0].title).toBe('公告标题');
    expect(rows[0].link).toBe(new URL('/info/1001/55.htm', url).href);
    expect(rows[0].description).toContain('完整招生正文');
    expect(rows[0].description).toContain('abc.pdf');
    expect(rows[0].pubDate.toISOString()).toBe('2026-09-10T16:00:00.000Z');
    await route(ctx);
    expect(got).toHaveBeenCalledTimes(3);
});

test('BJTU keeps TLS and hostname checks, parses the real list hierarchy and returns the right school', async () => {
    const ctx = context('sszs');
    got.mockResolvedValueOnce(
        article('<section class="sub_right_list"><ul class="list01"><li><a href="99.htm"><p class="timeListPartnerTitle">报考公告</p><div class="subListTime">2026-10-12</div></a></li></ul></section>')
    ).mockResolvedValueOnce(article('<div class="pageArticle">说明<a href="file.pdf">下载</a></div>'));
    await bjtu(ctx);
    expect(ctx.state.data.title).toBe('北京交通大学研究生院 - 硕士招生');
    expect(ctx.state.data.item[0]).toMatchObject({ title: '报考公告', link: 'https://yzb.bjtu.edu.cn/sszs/99.htm' });
    for (const [, options] of got.mock.calls) {
        expect(options.https.rejectUnauthorized).toBe(true);
        expect(options.https.checkServerIdentity).toBeUndefined();
        expect(() => options.hooks.beforeRedirect[0]({ url: new URL('http://yzb.bjtu.edu.cn/sszs/index.htm') })).toThrow();
    }
});

test('Tibet reads a valid column, Chinese dates and alternate detail container', async () => {
    const ctx = context('sszs');
    got.mockResolvedValueOnce(article('<div class="browse_b1"><ul class="list"><li><a href="info/1006/1631.htm">参考书</a><span class="list_right">2026年09月11日 点击：次</span></li></ul></div>')).mockResolvedValueOnce(
        article('<div id="vsb_content_2">参考书目</div>')
    );
    await utibet(ctx);
    expect(ctx.state.data.item[0]).toMatchObject({ description: '参考书目', pubDate: new Date('2026-09-10T16:00:00Z') });
});

test.each([
    [utibet, 'sszs', 'ENOTFOUND'],
    [hlju, 'zsgz-sszs', 'ECONNRESET'],
    [hlju, 'zsgz-sszs', 'ETIMEDOUT'],
    [bjtu, 'sszs', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE'],
])('source error survives case %# without duplicate retries', async (route, type, code) => {
    const err = Object.assign(new Error('source'), { code });
    got.mockRejectedValueOnce(err);
    const ctx = context(type);
    await expect(route(ctx)).rejects.toBe(err);
    expect(ctx.state.data).toBeUndefined();
    expect(got).toHaveBeenCalledTimes(1);
});

test('rejects a denial page even on HTTP 200 and never stores its placeholder as a detail', async () => {
    const ctx = context('zsxx-zsxx');
    got.mockResolvedValueOnce(article('<title>招生动态</title><ul><li>' + notice + '</li></ul>')).mockResolvedValueOnce(article('<title>安全验证</title><div id="vsb_content">占位</div>'));
    await expect(whsu(ctx)).rejects.toMatchObject({ feedFailure: 'site_rejected' });
    expect(ctx.saved.size).toBe(0);
    expect(ctx.state.data).toBeUndefined();
});

test('navigation and empty rows on a different column cannot become a feed', async () => {
    const ctx = context('zsxx-zsxx');
    got.mockResolvedValueOnce(article('<title>首页</title><ul><li>' + notice + '</li></ul>'));
    await expect(whsu(ctx)).rejects.toMatchObject({ feedFailure: 'empty_list' });
    expect(got).toHaveBeenCalledTimes(1);
});

test('unavailable source propagates HTTP 412 once without substituting a cached title', async () => {
    const ctx = context('zsxx-zsxx');
    const response = Object.assign(new Error('HTTP error'), { response: { statusCode: 412 } });
    got.mockRejectedValueOnce(response);
    await expect(whsu(ctx)).rejects.toBe(response);
    expect(got).toHaveBeenCalledTimes(1);
    expect(ctx.saved.size).toBe(0);
    expect(ctx.state.data).toBeUndefined();
});

test('limits concurrent details and preserves source order for overlapping requests', async () => {
    const ctx = context('zsgz-sszs');
    const rows = Array.from({ length: 10 }, (_, n) => '<li><a href="/info/1040/' + n + '.htm">招生公告' + n + '</a></li>');
    let active = 0;
    let peak = 0;
    got.mockResolvedValueOnce(article('<div class="news_nr_lb"><ul>' + rows.join('') + '</ul></div>')).mockImplementation(async () => {
        peak = Math.max(peak, ++active);
        await new Promise((resolve) => setImmediate(resolve));
        active--;
        return detail;
    });
    await hlju(ctx);
    expect(peak).toBe(3);
    expect(ctx.state.data.item.map((item) => item.title)).toEqual(Array.from({ length: 10 }, (_, n) => '招生公告' + n));
});

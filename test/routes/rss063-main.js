const got = require('@/utils/got');
const diagnostics = require('@/utils/feed-diagnostics');
const tjutcm = require('@/v2/tjutcm/yjsy');
const whut = require('@/v2/whut/gd');
const cqnu = require('@/v2/cqnu/graduate');
const djtu = require('@/v2/djtu/grs');
const uibe = require('@/v2/uibe/yjsy');
const lnu = require('@/v2/lnu/grs');
const sust = require('@/v2/sust/yjszs');

jest.mock('@/utils/got', () => jest.fn());

beforeEach(() => got.mockReset());

function context(type) {
    return { params: { type }, state: {}, cache: { tryGet: async (key, fn) => fn() } };
}

const routes = [
    {
        route: tjutcm,
        type: 'yjszs-sszsks',
        page: 'https://yjsy.tjutcm.edu.cn/zsgz/sszsks.htm',
        article: '/info/1168/2991.htm',
        list: '<ul class="talent_list"><li><a href="../info/1168/2991.htm"><div class="time"><span class="day">08</span><span class="year">2026-10</span></div><div class="info_con"><div class="title">招生咨询</div><span>查看详情</span></div></a></li></ul>',
        detail: '<div class="v_news_content">正文</div><ul style="list-style-type:none;"><li>附件</li></ul>',
        title: '招生咨询',
        day: '2026-10-08',
    },
    {
        route: whut,
        type: 'zs',
        page: 'http://gd.whut.edu.cn/zsxx/tzgg/',
        article: '202610/t20261008_1435265.shtml',
        list: '<div class="article-table"><div class="article-table-head">标题</div><a class="article-table-row" href="202610/t20261008_1435265.shtml"><span class="article-table-title"><span>网上报名公告</span></span><time class="article-table-date">2026-10-08</time></a></div>',
        detail: '<article><div class="article-body">正文</div></article>',
        title: '网上报名公告',
        day: '2026-10-08',
    },
    {
        route: cqnu,
        type: 'zsgz1-sszs-tzgg',
        page: 'https://graduate.cqnu.edu.cn/yjszs/sstzgg.htm',
        article: '/info/10636/103907.htm',
        list: '<div class="list-main"><div class="list_ul"><ul><li><span>2026-12-18</span><a title="" href="../info/10636/103907.htm">考点公告</a></li></ul></div></div>',
        detail: '<div id="vsb_content">正文</div>',
        title: '考点公告',
        day: '2026-12-18',
    },
    {
        route: djtu,
        type: undefined,
        page: 'https://grs.djtu.edu.cn/News.html',
        article: '/News/138.html',
        list: '<ul class="list"><li><a href="/News/138.html"><span class="idate">20<i>4月</i></span><span class="stitle">调剂公告</span></a><span class="sdate">2026-04-20</span></li></ul>',
        detail: '<div class="minfo"><div class="content">正文</div></div>',
        title: '调剂公告',
        day: '2026-04-20',
    },
    {
        route: uibe,
        type: '400',
        page: 'https://yjsy.uibe.edu.cn/yjszs/sszs/sszstzgg/index.htm',
        article: 'notice.htm',
        list: '<section class="subPage"><ul class="gpAvgList"><li><a href="notice.htm"><div class="gpArticleDate"><b>11</b><span>2026-12</span></div><p class="gpArticleTitle">考生须知</p></a></li></ul></section>',
        detail: '<div class="gp-article">正文</div>',
        title: '考生须知',
        day: '2026-12-11',
    },
    {
        route: lnu,
        type: 'zsgz-sszs',
        page: 'https://grs.lnu.edu.cn/zsgz/sszs.htm',
        article: '/info/12250/77717.htm',
        list: '<div class="ny-right"><div class="list"><ul><li><a href="../info/12250/77717.htm" title="考试大纲"><span>2026-09-29</span><p>考试…</p></a></li></ul></div></div>',
        detail: '<div id="vsb_content">正文</div>',
        title: '考试大纲',
        day: '2026-09-29',
    },
    {
        route: sust,
        type: 'sszs-zsml',
        page: 'https://yjszs.sust.edu.cn/sszs/zsml.htm',
        article: '/info/1015/111.htm',
        list: '<title>招生目录-陕西科技大学</title><div id="crmain"><table><tr><th>表头</th></tr><tr><td><a href="../info/1015/111.htm" title="专业目录">目录…</a></td><td>2026年9月2日</td></tr><tr><td><a href="./zsml/2.htm">下一页</a></td></tr></table></div>',
        detail: '<div class="v_news_content">正文</div>',
        title: '专业目录',
        day: '2026-09-02',
    },
    {
        route: sust,
        type: 'sszs-tzgg',
        page: 'https://yjszs.sust.edu.cn/sszs/tzgg.htm',
        article: '/info/1014/222.htm',
        list: '<title>通知公告-陕西科技大学</title><nav><a href="../info/1015/100.htm">其他栏目</a></nav><ul><li><a href="../info/1014/222.htm">调剂公告</a><span class="date">2026/4/12</span></li><li><a href="/info/1014/222.htm">重复</a></li></ul>',
        detail: '<div id="vsb_content">正文</div>',
        title: '调剂公告',
        day: '2026-04-12',
    },
];

test.each(routes)('parses the correct admission column $page', async ({ route, type, page, article, list, detail, title, day }) => {
    const ctx = context(type);
    const link = new URL(article, page).href;
    got.mockResolvedValueOnce({ data: list, statusCode: 200 }).mockResolvedValueOnce({ data: detail, statusCode: 200 });
    await route(ctx);
    const opts = expect.objectContaining({ https: { rejectUnauthorized: true }, retry: 0 });
    expect(got).toHaveBeenNthCalledWith(1, page, opts);
    expect(got).toHaveBeenNthCalledWith(2, link, opts);
    expect(got).toHaveBeenCalledTimes(2);
    expect(ctx.state.data.link).toBe(page);
    expect(ctx.state.data.item).toEqual([{ link, title, pubDate: new Date(day + 'T00:00:00+08:00'), description: expect.stringContaining('正文') }]);
    if (route === tjutcm) {
        expect(ctx.state.data.item[0].description).toContain('附件');
    }
});

test.each([
    [tjutcm, 'zsgz-bszsks', 'https://yjsy.tjutcm.edu.cn/zsgz/bszsks.htm'],
    [whut, 'zsxx-zsjz', 'http://gd.whut.edu.cn/zsxx/zsjz/'],
    [cqnu, 'yjszs-bstzgg', 'https://graduate.cqnu.edu.cn/yjszs/bstzgg.htm'],
    [uibe, '401', 'https://yjsy.uibe.edu.cn/cms/info.do?columnId=401'],
    [lnu, 'zsgz-bszs', 'https://grs.lnu.edu.cn/zsgz/bszs.htm'],
    [sust, 'bszs-tzgg', 'https://yjszs.sust.edu.cn/bszs/tzgg.htm'],
])('preserves other paths and rejects navigation-only pages (case %#)', async (route, type, page) => {
    got.mockResolvedValueOnce({ data: '<nav><a href="/about.htm">栏目导航</a></nav>', statusCode: 200 });
    await expect(route(context(type))).rejects.toMatchObject({ feedFailure: 'empty_list' });
    expect(got).toHaveBeenCalledWith(page, expect.any(Object));
});

test('legacy LNU rows keep their links, skip malformed entries and leave unknown days unset', async () => {
    const ctx = context('zsgz-bszs');
    got.mockResolvedValueOnce({
        data: '<table class="winstyle13579"><tr><td>表头</td></tr><tr><td><a href="javascript:void(0)">无效</a></td></tr><tr><td><a href="/info/2/3.htm">标题</a></td><td class="timestyle13579">2026/02/30</td></tr></table>',
    }).mockRejectedValueOnce(new Error('detail timeout'));
    await lnu(ctx);
    expect(ctx.state.data.item).toEqual([{ title: '标题', link: 'https://grs.lnu.edu.cn/info/2/3.htm', description: '标题' }]);
});

test('SUST reports an explicit denial and does not retry or publish an empty feed', async () => {
    const ctx = context('sszs-zsml');
    const headers = {};
    ctx.set = (key, value) => {
        headers[key] = value;
    };
    got.mockRejectedValueOnce(Object.assign(new Error('Forbidden'), { response: { statusCode: 403 } }));
    await diagnostics.observe(ctx, () => sust(ctx).catch(diagnostics.failed));
    expect(headers).toMatchObject({ 'X-RSS-Error': 'site_rejected', 'X-RSS-Source-Status': '403' });
    expect(got).toHaveBeenCalledTimes(1);
    expect(ctx.state.data).toBeUndefined();
});

test('SUST keeps dated article links and attachments, without reading binary or navigation links', async () => {
    const ctx = context('sszs-zsml');
    const data =
        '<div id="crmain"><ul><li><a href="../info/1015/111.htm">专业目录<time datetime="2026-09-10">09-10</time></a></li><li><a href="/info/123.pdf">下载</a><span>2026-09-11</span></li><li><a href="zsml/2.htm">下一页</a></li></ul></div>';
    got.mockResolvedValueOnce({ data }).mockResolvedValueOnce({ data: '<div class="v_news_content">正文</div>' });
    await sust(ctx);
    expect(got).toHaveBeenCalledTimes(2);
    expect(ctx.state.data.item).toMatchObject([
        { title: '专业目录', pubDate: new Date('2026-09-10T00:00:00+08:00'), description: '正文' },
        { title: '下载', link: 'https://yjszs.sust.edu.cn/info/123.pdf', description: '下载' },
    ]);
});

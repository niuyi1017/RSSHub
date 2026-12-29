jest.mock('@/utils/got', () => jest.fn());

const got = require('@/utils/got');
const route = require('@/v2/njmu/yjszs');

const title = '南京医科大学2027年接收推荐免试研究生第二批次报名通知';
const articlePath = '/2026/0928/c10193a307166/page.htm';
const articleUrl = `https://yjszs.njmu.edu.cn${articlePath}`;

const legacyHtml = `<ul id="wp_news_w6"><li><a href="${articlePath}">${title}</a><span class="news_meta">2026-09-28</span></li></ul>`;
const currentHtml = `<div class="col_news_list">
    <div class="jzlb"><div class="btt3"><a href="${articlePath}">${title}</a></div><div class="fbsj4">2026-09-28</div></div>
    <div class="jzlb"><div class="btt3">No article</div></div>
</div>`;

beforeEach(() => got.mockReset());

it.each([legacyHtml, currentHtml])('preserves the article identity and date across list layouts', async (html) => {
    got.mockResolvedValueOnce({ data: html }).mockResolvedValueOnce({ data: '<div class="wp_articlecontent"><p>Body</p></div>' });
    const ctx = {
        request: { params: { type: '10166' } },
        state: {},
        cache: { tryGet: jest.fn((key, callback) => callback()) },
    };

    await route(ctx);

    expect(ctx.state.data.item).toEqual([
        {
            title,
            link: articleUrl,
            pubDate: new Date('2026-09-27T16:00:00.000Z'),
            description: '<p>Body</p>',
        },
    ]);
    expect(ctx.cache.tryGet).toHaveBeenCalledTimes(1);
    expect(got).toHaveBeenLastCalledWith(articleUrl);
});

it.each([
    ['南京医科大学2026年全国优秀大学生暑期学院开放日活动公告', '南京医科大学2026年全国优秀大学生暑期学院开放日活动公告（更新...'],
    ['南京医科大学2026年全国优秀大学生暑期学院开放日活动公告（再次更新）', '南京医科大学2026年全国优秀大学生暑期学院开放日活动公告（再次更新）'],
])('uses the historical title only for the known layout migration', async (sourceTitle, expectedTitle) => {
    const path = '/2026/0623/c10193a303571/page.htm';
    const link = `https://yjszs.njmu.edu.cn${path}`;
    got.mockResolvedValueOnce({
        data: `<div class="col_news_list"><div class="jzlb"><div class="btt3"><a href="${path}">${sourceTitle}</a></div><div class="fbsj4">2026-09-11</div></div></div>`,
    });
    const cached = { link, title: 'Cached title', pubDate: new Date('2026-09-10T16:00:00.000Z'), description: '<p>Body</p>' };
    const ctx = {
        request: { params: { type: '10166' } },
        state: {},
        cache: { tryGet: jest.fn().mockResolvedValue(cached) },
    };

    await route(ctx);

    expect(ctx.state.data.item).toEqual([{ ...cached, title: expectedTitle }]);
});

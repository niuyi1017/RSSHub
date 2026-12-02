const got = require('@/utils/got');
const cheerio = require('cheerio');
const timezone = require('@/utils/timezone');
const { parseDate } = require('@/utils/parse-date');

const host = 'https://yjszs.njmu.edu.cn';
// Preserve the title + GUID keys YanBot already stored for these articles when the list layout changed.
const legacyAdmissionTitles = new Map([
    ['/2026/1013/c10193a307769/page.htm', ['关于2022级“5+3”一体化专业学生第三轮硕士专业确定暨导师双选的通知', '关于2022级“5+3”一体化专业学生第三轮硕士专业确定暨导师双选...']],
    ['/2026/0930/c10193a307285/page.htm', ['关于2022级“5+3”一体化专业学生第二轮硕士专业确定暨导师双选的通知', '关于2022级“5+3”一体化专业学生第二轮硕士专业确定暨导师双选...']],
    ['/2026/0918/c10193a306724/page.htm', ['关于做好2022级“5+3”一体化专业学生导师双选暨确定硕士阶段培养专业工作的通知', '关于做好2022级“5+3”一体化专业学生导师双选暨确定硕士阶段培...']],
    ['/2026/0911/c10193a306289/page.htm', ['关于开展2027年度南京医科大学“本-硕-博”贯通式菁英人才培养计划工作的通知', '关于开展2027年度南京医科大学“本-硕-博”贯通式菁英人才培养计...']],
    ['/2026/0623/c10193a303571/page.htm', ['南京医科大学2026年全国优秀大学生暑期学院开放日活动公告', '南京医科大学2026年全国优秀大学生暑期学院开放日活动公告（更新...']],
]);

module.exports = async (ctx) => {
    const { type } = ctx.request.params;
    // type = type.replace(/-/gi, '/');
    const pageUrl = `${host}/${type}/list.htm`;
    const response = await got(pageUrl);
    const $ = cheerio.load(response.data);
    const typeName = $('.Column_Anchor').text() || '研究生招生网';
    const legacyList = $('#wp_news_w6 li');
    const list = legacyList.length ? legacyList : $('.col_news_list .jzlb');
    const linkSelector = legacyList.length ? 'a' : '.btt3 a';
    const dateSelector = legacyList.length ? '.news_meta' : '.fbsj4';
    const useHistoricalTitles = !legacyList.length && type === '10166';
    const items = await Promise.all(
        list.toArray().flatMap((element) => {
            const item = $(element);
            const anchor = item.find(linkSelector).first();
            const itemPath = anchor.attr('href');
            if (!itemPath) {
                return [];
            }
            const sourceTitle = anchor.text();
            const itemDate = item.find(dateSelector).text();
            const itemUrl = itemPath.startsWith('http') ? itemPath : new URL(itemPath, pageUrl).href;
            const historicalTitle = useHistoricalTitles && itemUrl.startsWith(`${host}/`) ? legacyAdmissionTitles.get(itemUrl.slice(host.length)) : undefined;
            const itemTitle = historicalTitle?.[0] === sourceTitle ? historicalTitle[1] : sourceTitle;
            const article = ctx.cache.tryGet(itemUrl, async () => {
                let description = itemTitle;
                try {
                    const result = await got(itemUrl);
                    const $ = cheerio.load(result.data);
                    if ($('.wp_articlecontent').length > 0) {
                        description = $('.wp_articlecontent').html().trim();
                    } else {
                        description = itemTitle;
                    }
                } catch (e) {
                    description = itemTitle;
                }
                return {
                    title: itemTitle,
                    link: itemUrl,
                    pubDate: timezone(parseDate(itemDate), 8),
                    description,
                };
            });
            return historicalTitle ? article.then((cached) => ({ ...cached, title: itemTitle })) : article;
        })
    );
    ctx.state.data = {
        title: `南京医科大学研究生招生网 - ${typeName}`,
        link: pageUrl,
        description: `南京医科大学研究生招生网 - ${typeName}`,
        item: items,
    };
};

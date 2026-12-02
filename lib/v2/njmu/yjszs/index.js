const got = require('@/utils/got');
const cheerio = require('cheerio');
const timezone = require('@/utils/timezone');
const { parseDate } = require('@/utils/parse-date');

const host = 'https://yjszs.njmu.edu.cn';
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
    const items = await Promise.all(
        list.toArray().flatMap((element) => {
            const item = $(element);
            const anchor = item.find(linkSelector).first();
            const itemPath = anchor.attr('href');
            if (!itemPath) {
                return [];
            }
            const itemTitle = anchor.text();
            const itemDate = item.find(dateSelector).text();
            const itemUrl = itemPath.startsWith('http') ? itemPath : new URL(itemPath, pageUrl).href;
            return ctx.cache.tryGet(itemUrl, async () => {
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
        })
    );
    ctx.state.data = {
        title: `南京医科大学研究生招生网 - ${typeName}`,
        link: pageUrl,
        description: `南京医科大学研究生招生网 - ${typeName}`,
        item: items,
    };
};

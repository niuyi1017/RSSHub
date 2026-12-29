const cheerio = require('cheerio');
const { getInstance } = require('@/utils/puppy');
const timezone = require('@/utils/timezone');
const { parseDate } = require('@/utils/parse-date');

const host = 'https://yjs.cqupt.edu.cn';
module.exports = async (ctx) => {
    let { type } = ctx.request.params;
    type = type.replace(/-/gi, '/');
    const pageUrl = `${host}/${type}.htm`;
    const { html: content } = await getInstance().scrapeUrl(pageUrl, { selector: '.container ul li a[href]' });

    const $ = cheerio.load(content);
    const typeName = $('.second-nav .active').text() || '研工部';
    const list = $('.container ul li');

    const items = Array.from(list).map((item) => {
        item = $(item);
        const itemDate = item.find('.time').text();
        const aTag = item.find('a');
        const itemTitle = aTag.attr('title') || aTag.text();
        const itemPath = aTag.attr('href');
        let itemUrl = '';
        if (itemPath.startsWith('http')) {
            itemUrl = itemPath;
        } else {
            itemUrl = new URL(itemPath, pageUrl).href;
        }
        return {
            title: itemTitle,
            link: itemUrl,
            description: itemTitle,
            pubDate: timezone(parseDate(itemDate), 8),
        };
    });

    ctx.state.data = {
        title: `重庆邮电大学研工部 - ${typeName}`,
        link: pageUrl,
        description: `重庆邮电大学研工部 - ${typeName}`,
        item: items,
    };
};

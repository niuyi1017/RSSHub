const cheerio = require('cheerio');
const { getInstance } = require('@/utils/puppy');
const timezone = require('@/utils/timezone');
const { parseDate } = require('@/utils/parse-date');

const host = 'https://www.bfa.edu.cn';
module.exports = async (ctx) => {
    let { type } = ctx.request.params;
    type = type.replace(/-/gi, '/');
    const pageUrl = `${host}/yanjiusheng/${type}.htm`;
    const { html: content } = await getInstance().scrapeUrl(pageUrl, { selector: '.fy-list ul li a[href]' });

    const $ = cheerio.load(content);
    const typeName = $('.pban a.on').text() || '研究生院';
    const list = $('.fy-list ul li');

    const items = Array.from(list).map((item) => {
        item = $(item);
        const itemDate = item.find('span').text();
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
        title: `北京电影学院研究生院 - ${typeName}`,
        link: pageUrl,
        description: `北京电影学院研究生院 - ${typeName}`,
        item: items,
    };
};

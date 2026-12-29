const cheerio = require('cheerio');
const timezone = require('@/utils/timezone');
const { parseDate } = require('@/utils/parse-date');
const { getInstance } = require('@/utils/puppy');

const host = 'https://yjsy.swupl.edu.cn';
module.exports = async (ctx) => {
    let { type } = ctx.request.params;
    type = type.replace(/-/gi, '/');
    const pageUrl = `${host}/${type}/`;

    const scraper = getInstance();
    const { html: content } = await scraper.scrapeUrl(pageUrl, { selector: '.admission ul li a[href]' });
    const $ = cheerio.load(content);

    const typeName = $('.site_wrap h2').text() || '研究生院';
    const list = $('.admission ul li');

    const items = Array.from(list).map((item) => {
        item = $(item);
        const itemDateDay = item.find('.time em').text();
        const itemDateYearMonth = item.find('.time span').text();
        const itemDate = `${itemDateYearMonth}.${itemDateDay}`;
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
        title: `西南政法大学 - ${typeName}`,
        link: pageUrl,
        description: `西南政法大学 - ${typeName}`,
        item: items,
    };
};

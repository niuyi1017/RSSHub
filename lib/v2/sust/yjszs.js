const { createRoute } = require('@/v2/utils/news-list-template');
const { admissionItem, admissionOptions } = require('@/v2/utils/admission-item');

module.exports = createRoute({
    ...admissionOptions,
    admission: true,
    host: 'https://yjszs.sust.edu.cn',
    buildPageUrl: (host, type) => `${host}/${type}.htm`,
    typeNameSelector: 'title',
    typeName: '研究生招生信息网',
    feedTitle: (name) => `陕西科技大学研究生招生信息网 - ${name.split('-')[0].trim()}`,
    // 目录和通知公告使用各自的栏目页。以文章链接定位记录，跳过表格表头、栏目导航和翻页链接。
    listSelector: '#crmain a[href], a[href*="/info/"], a[href^="info/"]',
    listItemParser: (anchor, $, pageUrl) => {
        if (anchor.closest('nav, header, footer, .nav, .pagination, .pages').length) {
            return null;
        }
        const row = anchor.closest('li, tr, dd, .news-item, .list-item');
        const time = row.find('time, .time, .date, [class^="timestyle"]').first();
        const month = row.find('.art-date .ym').first().text().trim();
        const day = row.find('.art-date .day').first().text().trim();
        const date = month && day ? `${month}-${day}` : time.attr('datetime') || time.text() || row.clone().find('a').remove().end().text();
        const title = anchor.find('.art-body h3').first().text().trim() || anchor.clone().find('time, .time, .date, [class^="timestyle"]').remove().end().text();
        const item = admissionItem(anchor, pageUrl, { title, date });
        if (!item) {
            return null;
        }
        const url = new URL(item.link);
        const article = /\/info\/\d+\/\d+\.html?$/i.test(url.pathname);
        const attachment = /\.(?:pdf|docx?|xlsx?)$/i.test(url.pathname);
        return (article || (item.date && attachment)) && url.origin === new URL(pageUrl).origin ? item : null;
    },
    detailContentSelector: '.v_news_content, #vsb_content',
});

const { createRoute } = require('@/v2/utils/news-list-template');
const { admissionItem, admissionOptions } = require('@/v2/utils/admission-item');

module.exports = createRoute({
    ...admissionOptions,
    host: 'https://yjsy.uibe.edu.cn',
    typePreprocess: (type) => type.replace('-', '/'),
    // “硕士招生”首页通过脚本跳转到硕士招生通知公告。其他栏目仍使用原来的编号。
    buildPageUrl: (host, type) => (type === '400' ? `${host}/yjszs/sszs/sszstzgg/index.htm` : `${host}/cms/info.do?columnId=${type}`),
    typeNameSelector: 'title',
    typeName: '硕士生招生',
    feedTitle: (name) => `对外经济贸易大学研究生招生网 - ${name.split('_')[0].trim()}`,
    listSelector: '.subPage .gpAvgList li, .articleList li',
    listItemParser: (row, $, pageUrl) => {
        const yearMonth = row.find('.gpArticleDate span').text().trim();
        return admissionItem(row.find('a[href]').first(), pageUrl, {
            title: row.find('.gpArticleTitle').text(),
            date: yearMonth ? `${yearMonth}-${row.find('.gpArticleDate b').text()}` : row.find('span').first().text(),
        });
    },
    detailContentSelector: '.gp-article, #article .body',
});

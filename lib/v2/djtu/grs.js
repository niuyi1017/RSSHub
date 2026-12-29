const { createRoute } = require('@/v2/utils/news-list-template');
const { admissionItem, admissionOptions } = require('@/v2/utils/admission-item');

module.exports = createRoute({
    ...admissionOptions,
    host: 'https://grs.djtu.edu.cn',
    feedTitle: () => '大连交通大学 - 研究生招生复试与调剂',
    typePreprocess: () => '',
    buildPageUrl: (host) => `${host}/News.html`,
    listSelector: 'ul.list li',
    listItemParser: (row, $, pageUrl) =>
        admissionItem(row.find('a[href^="/News/"], a[href^="News/"]').first(), pageUrl, {
            title: row.find('.stitle').text(),
            date: row.find('.sdate').text(),
        }),
    detailContentSelector: '.minfo .content',
});

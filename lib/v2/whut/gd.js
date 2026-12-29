const { createRoute } = require('@/v2/utils/news-list-template');
const { admissionItem, admissionOptions } = require('@/v2/utils/admission-item');

module.exports = createRoute({
    ...admissionOptions,
    host: 'http://gd.whut.edu.cn',
    typePreprocess: (type) => type.replace('-', '/'),
    // 校方“招生信息”栏目通过脚本跳转到通知公告。直接访问落地页。
    buildPageUrl: (host, type) => `${host}/${type === 'zs' ? 'zsxx/tzgg' : type}/`,
    typeNameSelector: 'title',
    typeName: '研究生院',
    feedTitle: (name) => `武汉理工大学研究生院 - ${name.split('-')[0].trim()}`,
    listSelector: '.article-table a.article-table-row, .list-box li',
    listItemParser: (row, $, pageUrl) =>
        admissionItem(row.is('a') ? row : row.find('a[href]').first(), pageUrl, {
            title: row.find('.article-table-title').text(),
            date: row.find('time, .article-table-date').first().text() || row.find('span').first().text(),
        }),
    detailContentSelector: '.article-body, #art_content',
});

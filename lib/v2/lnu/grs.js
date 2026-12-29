const { createRoute } = require('@/v2/utils/news-list-template');
const { admissionItem, admissionOptions } = require('@/v2/utils/admission-item');

module.exports = createRoute({
    ...admissionOptions,
    host: 'https://grs.lnu.edu.cn',
    buildPageUrl: (host, type) => `${host}/${type}.htm`,
    typeNameSelector: 'title',
    typeName: '研究生院',
    feedTitle: (name) => `辽宁大学研究生院 - ${name.split('-')[0].trim()}`,
    listSelector: '.ny-right .list li, .winstyle13579 tr',
    listItemParser: (row, $, pageUrl) =>
        admissionItem(row.find('a[href]').last(), pageUrl, {
            title: row.find('a p').text(),
            date: row.find('.timestyle13579, span').first().text(),
        }),
    detailContentSelector: '#vsb_content',
});

const { createRoute } = require('@/v2/utils/news-list-template');
const { admissionItem, admissionOptions } = require('@/v2/utils/admission-item');

module.exports = createRoute({
    ...admissionOptions,
    host: 'https://graduate.cqnu.edu.cn',
    buildPageUrl: (host, type) => `${host}/${type === 'zsgz1/sszs/tzgg' ? 'yjszs/sstzgg' : type}.htm`,
    typeNameSelector: 'title',
    typeName: '研究生院',
    feedTitle: (name) => `重庆师范大学研究生院 - ${name.split('-')[0].trim()}`,
    listSelector: '.list-main .list_ul li, .listBottom ul li',
    listItemParser: (row, $, pageUrl) =>
        admissionItem(row.find('a[href]').first(), pageUrl, {
            date: row.find('.time, span').first().text(),
        }),
    detailContentSelector: '#vsb_content',
});

const { createRoute } = require('@/v2/utils/news-list-template');

module.exports = createRoute({
    host: 'https://yjszs.yzu.edu.cn',
    typeName: '研究生招生信息网',
    feedTitle: (typeName) => `扬州大学研究生招生信息网 - ${typeName}`,
    buildPageUrl: (host, type) => `${host}/${type}.htm`,
    fetchMethod: 'puppy',
    typeNameSelector: '.wp_listcolumn a.selected',
    listSelector: '.newsList li',
    readySelector: '.newsList li a[href]',
    listParser: { dateSelector: 'span', linkSelector: 'a[href]' },
});

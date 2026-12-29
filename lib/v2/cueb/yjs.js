const { createRoute } = require('@/v2/utils/news-list-template');

module.exports = createRoute({
    host: 'https://yjs.cueb.edu.cn',
    typeName: '研招办',
    feedTitle: (typeName) => `首都经济贸易大学研招办 - ${typeName}`,
    buildPageUrl: (host, type) => host + '/' + (type === 'zsks/zsdt' ? 'zsgz/zsdtnew' : type) + '/index.htm',
    typeNameSelector: '.position',
    listSelector: '.page-list46 .block-list li, .news_list .box li',
    listParser: { dateSelector: '.gpArticleDate, .date', linkSelector: 'a[href]' },
    fetchDetail: true,
    detailContentSelector: '.gp-article, #text',
});

const { createRoute } = require('@/v2/utils/news-list-template');

module.exports = createRoute({
    host: 'https://yjs.cqupt.edu.cn',
    typeName: '研工部',
    feedTitle: (typeName) => `重庆邮电大学研工部 - ${typeName}`,
    buildPageUrl: (host, type) => `${host}/${type}.htm`,
    fetchMethod: 'puppy',
    typeNameSelector: '.second-nav .active',
    listSelector: '.container ul li:has(.time)',
    readySelector: '.container ul li:has(.time) a[href]',
    listParser: { dateSelector: '.time', linkSelector: 'a[href]' },
});

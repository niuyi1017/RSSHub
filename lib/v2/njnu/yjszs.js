const { createRoute } = require('@/v2/utils/news-list-template');

module.exports = createRoute({
    host: 'https://yjszs.njnu.edu.cn',
    typeName: '研究生招生网',
    feedTitle: (typeName) => `南京师范大学研究生招生网 - ${typeName}`,
    buildPageUrl: (host, type) => `${host}/${type}.htm`,
    fetchMethod: 'puppy',
    listSelector: '.sy-con ul li',
    readySelector: '.sy-con ul li a[href]',
    limit: 10,
    listParser: { dateSelector: 'i', linkSelector: 'a[href]' },
});

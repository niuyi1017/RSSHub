const { createRoute } = require('@/v2/utils/news-list-template');

module.exports = createRoute({
    host: 'https://www.bfa.edu.cn',
    typeName: '研究生院',
    feedTitle: (typeName) => `北京电影学院 - ${typeName}`,
    buildPageUrl: (host, type) => `${host}/yanjiusheng/${type}.htm`,
    fetchMethod: 'puppy',
    typeNameSelector: '.pban a.on',
    listSelector: '.fy-list ul li',
    readySelector: '.fy-list ul li a[href]',
    listParser: { dateSelector: 'span', linkSelector: 'a[href]' },
});

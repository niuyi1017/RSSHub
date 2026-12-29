const { createRoute } = require('@/v2/utils/news-list-template');

const host = 'https://cdibb.tongji.edu.cn';

module.exports = createRoute({
    admission: true,
    host,
    typeName: '研究生招生',
    typeNameSelector: '.insideh2, body:not(:has(.insideh2)) .nav-path a:last-of-type',
    feedTitle: (typeName) => `同济大学职业技术教育学院 - ${typeName.trim()}`,
    buildPageUrl: (host, type) => `${host}/${type === '17655' ? '37920' : type}/list.htm`,
    listSelector: '.data-list2 li a[href], .data-list li a[href]',
    listItemParser: (article, $) => {
        const current = article.closest('.data-list2').length;
        if (!current && $('.data-list2 li a[href]').length) {
            return null;
        }
        const date = current ? article.children('span').first().text() : article.parent().find('.data-list-time').text();
        const text = current ? article.clone().children('span').remove().end().text() : article.text();
        return { title: article.attr('title') || text, link: article.attr('href'), date: date.trim() };
    },
    fetchDetail: true,
    shouldFetchDetail: (link) => new URL(link).origin === host,
    detailContentSelector: '.view-cnt, .wp_articlecontent',
    detailExtraSelectors: ['ul[style="list-style-type:none;"]'],
});

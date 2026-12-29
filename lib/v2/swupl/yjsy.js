const { createRoute } = require('@/v2/utils/news-list-template');

module.exports = createRoute({
    host: 'https://yjsy.swupl.edu.cn',
    typeName: '研究生院',
    feedTitle: (typeName) => `西南政法大学 - ${typeName}`,
    buildPageUrl: (host, type) => `${host}/${type}/`,
    fetchMethod: 'puppy',
    typeNameSelector: '.site_wrap h2',
    listSelector: '.admission ul li',
    readySelector: '.admission ul li a[href]',
    listItemParser: ($row) => {
        const a = $row.find('a[href]').first();
        const month = $row.find('.time span').text().trim();
        const day = $row.find('.time em').text().trim();
        return {
            title: a.attr('title') || a.text(),
            link: a.attr('href'),
            date: month && day ? month.replace(/[./]/g, '-') + '-' + day : $row.find('.time').text().trim(),
        };
    },
});

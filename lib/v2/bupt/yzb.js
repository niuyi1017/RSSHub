const { createRoute } = require('@/v2/utils/news-list-template');

module.exports = createRoute({
    host: 'https://yzb.bupt.edu.cn',
    typeName: '研究生招生网',
    feedTitle: (typeName) => `北京邮电大学 - ${typeName}`,
    buildPageUrl: (host) => `${host}/index.htm`,
    fetchMethod: 'puppy',
    listSelector: '.home2 .h2-b .tab1:first .tab li',
    readySelector: '.home2 .h2-b .tab1 .tab li a[href]',
    typePreprocess: () => '',
    listItemParser: ($row) => {
        const a = $row.find('a[href]').first();
        const month = $row.find('.date p').text().trim();
        const day = $row.find('.date span').text().trim();
        return {
            title: a.attr('title') || a.find('.con h3').text() || a.text(),
            link: a.attr('href'),
            date: month && day ? month.replace(/[./]/g, '-') + '-' + day : $row.find('.date').text().trim(),
        };
    },
});

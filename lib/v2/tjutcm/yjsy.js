const { createRoute } = require('@/v2/utils/news-list-template');
const { admissionItem, admissionOptions } = require('@/v2/utils/admission-item');

module.exports = createRoute({
    ...admissionOptions,
    host: 'https://yjsy.tjutcm.edu.cn',
    buildPageUrl: (host, type) => `${host}/${type === 'yjszs/sszsks' ? 'zsgz/sszsks' : type}.htm`,
    typeNameSelector: 'title',
    typeName: '研究生院',
    feedTitle: (name) => `天津中医药大学研究生院 - ${name.split('-')[0].trim()}`,
    listSelector: '.talent_list li, .winstyle249661 tr',
    listItemParser: (row, $, pageUrl) => {
        const yearMonth = row.find('.time .year').text().trim();
        return admissionItem(row.find('a[href]').first(), pageUrl, {
            title: row.find('.info_con .title').text(),
            date: yearMonth ? `${yearMonth}-${row.find('.time .day').text()}` : row.find('.timestyle249661').text(),
        });
    },
    detailContentSelector: '.v_news_content',
    detailExtraSelectors: ['ul[style="list-style-type:none;"]'],
});

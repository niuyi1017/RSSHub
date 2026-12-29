const news = require('@/v2/utils/network-school');

module.exports = news({
    school: '西藏大学研究生招生信息网',
    section: '研究生招生信息网',
    origin: 'https://yjszs.utibet.edu.cn',
    path: (type) => '/' + type.replace(/-/g, '/') + '.htm',
    column: '.browse_a a:last-child',
    rows: '.browse_b1 .list li',
    vsbHeading: '硕士招生',
    date: '.list_right',
    limit: 20,
    content: '#vsb_content, #vsb_content_2, .v_news_content',
});

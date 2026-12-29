const news = require('@/v2/utils/network-school');

module.exports = news({
    school: '黑龙江大学研究生院',
    section: '研究生院',
    origin: 'https://yjsy.hlju.edu.cn',
    path: (type) => '/' + type.replace(/-/g, '/') + '.htm',
    column: '.lmy_lmtitle span',
    rows: '.news_nr_lb ul li',
    vsbHeading: '硕士招生',
    date: 'span',
    content: '#vsb_content, .v_news_content',
});

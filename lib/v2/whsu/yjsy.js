const news = require('@/v2/utils/network-school');

module.exports = news({
    school: '武汉体育学院研究生院',
    section: '招生动态',
    origin: 'https://yjsy.whsu.edu.cn',
    path: (type) => (type === 'zsxx-zsxx' ? '/zsgz/zsdt.htm' : '/' + type.replace(/-/g, '/') + '.htm'),
    column: '.partTitle h3',
    rows: '.titleList li',
    vsbHeading: '招生动态',
    date: 'span',
    content: '#vsb_content, .v_news_content',
});

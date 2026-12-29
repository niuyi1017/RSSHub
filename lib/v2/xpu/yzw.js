const news = require('@/v2/utils/network-school');

module.exports = news({
    school: '西安工程大学研究生招生信息网',
    section: '招生动态',
    origin: 'https://yzw.xpu.edu.cn',
    path: (type) => '/index/' + (type === 'tzgg1' ? 'zsdt' : type) + '.htm',
    column: '.wape-left div',
    rows: 'ul.ss li',
    date: 'span',
    content: '#vsb_content, .v_news_content',
});

const { createRoute } = require('@/v2/utils/news-list-template');

const common = {
    admission: true,
    host: 'https://wgyxy.henau.edu.cn',
    feedTitle: (typeName) => `河南农业大学外国语学院 - ${typeName}`,
    typeNameSelector: '.list_l a.cur',
    fetchDetail: true,
    gotOptions: { https: { rejectUnauthorized: true } },
};

const legacyRoute = createRoute({
    ...common,
    typeName: '外国语学院',
    buildPageUrl: (host, type) => `${host}/plus/list.php?tid=${type}`,
    typePreprocess: (type) => type,
    listSelector: '.list_box ul li',
    listParser: { dateSelector: 'span.datetime' },
    encoding: 'gb2312',
    detailContentSelector: '.content',
});

const notices = createRoute({
    ...common,
    typeName: '通知公告',
    buildPageUrl: (host, type) => `${host}/${type === '42' ? 'index/tzgg' : type}.htm`,
    listSelector: '.text-list li',
    listParser: { dateSelector: '.ddd' },
    detailContentSelector: '.v_news_content',
});

module.exports = (ctx) => {
    const type = ctx.params?.type || ctx.request.params.type;
    return /^\d+$/.test(type) && type !== '42' ? legacyRoute(ctx) : notices(ctx);
};

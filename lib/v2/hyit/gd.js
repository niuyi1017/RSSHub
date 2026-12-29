const { createRoute } = require('@/v2/utils/news-list-template');

const common = {
    admission: true,
    buildPageUrl: (host, type) => `${host}/${type}.htm`,
    typeNameSelector: '#index a:last-of-type',
    fetchDetail: true,
    detailExtraSelectors: ['ul[style="list-style-type:none;"]'],
    gotOptions: { dnsLookupIpVersion: 'ipv4', https: { rejectUnauthorized: true } },
};

const legacyRoute = createRoute({
    ...common,
    host: 'https://gd.hyit.edu.cn',
    typeName: '研究生院',
    feedTitle: (typeName) => `淮阴工学院研究生院 - ${typeName}`,
    listSelector: '#Result li',
    listParser: { linkSelector: 'span.title a', dateSelector: 'span.posttime' },
    detailContentSelector: '.v_news_content',
});

const admissionsRoute = createRoute({
    ...common,
    host: 'https://gd.hau.edu.cn',
    typeName: '招生通知公告',
    feedTitle: (typeName) => `淮安大学（原淮阴工学院）研究生院 - ${typeName}`,
    typePreprocess: (type) => (type === 'zsgz' ? 'zsxx/tzgg' : type.replace(/^zsgz-/, 'zsxx-').replace(/-/g, '/')),
    listSelector: '.ny-right .list li',
    listParser: { dateSelector: 'em' },
    detailContentSelector: '#vsb_content, .v_news_content',
});

module.exports = (ctx) => {
    const type = ctx.params?.type || ctx.request.params.type;
    return /^(zsgz|zsxx)(-|$)/.test(type) ? admissionsRoute(ctx) : legacyRoute(ctx);
};

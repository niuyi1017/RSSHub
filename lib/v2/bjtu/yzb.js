const tls = require('node:tls');
const news = require('@/v2/utils/network-school');

module.exports = news({
    school: '北京交通大学研究生院',
    section: '硕士招生',
    origin: 'https://yzb.bjtu.edu.cn',
    path: (type) => '/' + type.replace(/-/g, '/') + '/index.htm',
    column: '.zs_subPage_Title',
    rows: '.sub_right_list ul li',
    title: '.timeListPartnerTitle',
    date: '.subListTime',
    content: '.pageArticle',
    // This host needs the local trust store on some clients. Do not change
    // global trust, disable TLS verification or override hostname checks.
    trust: () => (typeof tls.getCACertificates === 'function' ? { certificateAuthority: [...new Set([...tls.getCACertificates('default'), ...tls.getCACertificates('system')])] } : {}),
});

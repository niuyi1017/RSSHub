// Shared by the admission lists that use a title, an article link and a local calendar date.
const admissionOptions = {
    gotOptions: { https: { rejectUnauthorized: true }, retry: 0, followRedirect: false },
    fetchDetail: true,
    shouldFetchDetail(link, pageUrl) {
        const article = new URL(link);
        // Keep links to other schools and downloadable files, but don't fetch them as article HTML.
        return article.origin === new URL(pageUrl).origin && !/\.(?:pdf|docx?|xlsx?|pptx?|zip|rar|7z)$/i.test(article.pathname);
    },
};

function admissionItem(anchor, pageUrl, { title, date }) {
    const href = anchor.attr('href')?.trim();
    const text = (anchor.attr('title')?.trim() || title?.trim() || anchor.text().trim()).replace(/\s+/g, ' ');
    if (!text || !href || href.startsWith('#')) {
        return null;
    }
    let link;
    try {
        link = new URL(href, pageUrl);
    } catch {
        return null;
    }
    if (!['https:', 'http:'].includes(link.protocol) || link.username || link.password || link.href === pageUrl) {
        return null;
    }
    const match = date?.match(/(20\d{2}|19\d{2})\s*[-./年]\s*(\d{1,2})\s*[-./月]\s*(\d{1,2})/);
    const day = match && [match[1], match[2].padStart(2, '0'), match[3].padStart(2, '0')].join('-');
    const valid = day && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().startsWith(day);
    return { title: text, link: link.href, date: valid ? day : undefined };
}

module.exports = { admissionItem, admissionOptions };

// Word/Excel exports repeat the same inline layout on tens of thousands of cells.
// Reduce layout only, before storing article HTML or rendering the feed. Keep all
// elements, content, identifiers, classes, links, span counts and visibility rules.
const layout = /^(?:margin|padding|border)(?:-[a-z-]+)?$|^(?:text-align|text-indent|line-height|font-family|font-size|width|height|letter-spacing|vertical-align|text-wrap-mode)$/i;
const style = (value) => {
    // Don't try to parse arbitrary style sheets (e.g. data URLs and quoted ';').
    if (/["'\\{}]|\/\*|url\s*\(/i.test(value)) {
        return value;
    }
    return value
        .split(';')
        .filter((rule) => rule.trim() && !layout.test(rule.split(':', 1)[0].trim()))
        .join(';')
        .trim();
};

module.exports = function compactTables(content) {
    const original = content.html()?.trim() || '';
    if (Buffer.byteLength(original) < 128 * 1024 || !content.find('table').length) {
        return original;
    }

    content.find('table, table tr, table th, table td, table col, table tbody, table thead, table tfoot, table p, table span, table font').each((_, node) => {
        const attrs = node.attribs;
        for (const attr of ['width', 'height', 'align', 'valign', 'cellspacing', 'cellpadding', 'border']) {
            delete attrs[attr];
        }
        if (attrs.style) {
            const remaining = style(attrs.style);
            if (remaining) {
                attrs.style = remaining;
            } else {
                delete attrs.style;
            }
        }
    });
    return content.html().trim();
};

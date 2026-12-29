// Keep diagnostics request-scoped, including concurrent browser and ordinary requests.
// Only allowlisted fields and numeric observations may cross the RSSHub boundary.
const { AsyncLocalStorage } = require('async_hooks');
const active = new AsyncLocalStorage();
const stages = new Set(['browser_start', 'navigate', 'list', 'route']);
const errors = new Set([
    'browser_unavailable',
    'browser_timeout',
    'browser_capacity',
    'browser_mismatch',
    'dns_failure',
    'tls_failure',
    'site_rejected',
    'empty_list',
    'route_error',
    'upstream_reset',
    'timeout',
    'network',
    'rsshub_http',
]);

// Inspect the document title only. An article about a restricted site is valid.
function checkTitle(title) {
    if (/^(?:安全验证|访问验证|访问受限|访问被拒绝|访问限制|验证码|人机验证|请完成安全验证|Access denied|Just a moment\.{3}|Precondition Failed)(?:\s*[-|–—_]\s*.*)?$/i.test(String(title || '').trim())) {
        throw failure('site_rejected');
    }
}

function mark(stage, { browser, status, items, navigationMs } = {}) {
    const data = active.getStore();
    if (!data || !stages.has(stage)) {
        return;
    }
    data.stage = stage;
    if (browser !== undefined) {
        data.browser = data.browser || browser;
    }
    if (Number.isInteger(status) && status >= 100 && status <= 599) {
        data.status = status;
    }
    if (Number.isSafeInteger(items) && items >= 0) {
        data.items = items;
    }
    if (Number.isSafeInteger(navigationMs) && navigationMs >= 0) {
        data.navigationMs = navigationMs;
    }
}

function failure(code) {
    // The transport wraps most route failures in 404. Preserve the actual class separately.
    const error = new Error(code);
    error.feedFailure = code;
    return error;
}

function classify(err, meta) {
    if (errors.has(err.feedFailure)) {
        return err.feedFailure;
    }
    if ([401, 403, 412, 429, 451].includes(meta.status)) {
        return 'site_rejected';
    }
    const codes = [err.code, err.cause?.code, err.cause?.cause?.code];
    if (codes.some((code) => code === 'ENOTFOUND' || code === 'EAI_AGAIN') || (codes.includes('ETIMEDOUT') && [err.event, err.cause?.event].includes('lookup'))) {
        return 'dns_failure';
    }
    if (codes.some((code) => /^(?:CERT_|ERR_TLS_CERT_|UNABLE_TO_VERIFY_LEAF_SIGNATURE|UNABLE_TO_GET_ISSUER_CERT|DEPTH_ZERO_SELF_SIGNED_CERT|SELF_SIGNED_CERT_IN_CHAIN)/.test(code))) {
        return 'tls_failure';
    }
    if (codes.includes('ECONNRESET') || err.message === 'socket hang up') {
        return 'upstream_reset';
    }
    if (err.name === 'TimeoutError' || err.code === 'ETIMEDOUT') {
        return meta.browser ? 'browser_timeout' : 'timeout';
    }
    if (err.name === 'RequestError' || ['ECONNREFUSED', 'EAI_AGAIN', 'ENOTFOUND'].includes(err.code)) {
        return 'network';
    }
    if (meta.status >= 400) {
        return 'rsshub_http';
    }
    return 'route_error';
}

function failed(err) {
    const data = active.getStore();
    if (!data) {
        return;
    }
    mark(data.stage || 'route', { status: err.response?.statusCode });
    data.error = classify(err, data);
}

async function observe(ctx, next) {
    const meta = {};
    await active.run(meta, next);
    if (ctx.headerSent) {
        return;
    }
    if (meta.stage) {
        ctx.set('X-RSS-Stage', meta.stage);
    }
    if (meta.error) {
        ctx.set('X-RSS-Error', meta.error);
    }
    if (meta.browser !== undefined) {
        ctx.set('X-RSS-Browser', meta.browser ? '1' : '0');
    }
    if (meta.status) {
        ctx.set('X-RSS-Source-Status', String(meta.status));
    }
    if (meta.navigationMs !== undefined) {
        ctx.set('X-RSS-Navigation-Ms', String(meta.navigationMs));
    }
    if (meta.items !== undefined) {
        ctx.set('X-RSS-Items', String(meta.items));
    }
}

module.exports = { observe, mark, failure, failed, checkTitle };

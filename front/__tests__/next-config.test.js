/**
 * @jest-environment node
 */
const nextConfig = require('../next.config.js');

// headers() の中で process.env を読むため、環境変数を切り替えて呼び直せる
const getHeaders = async () => {
  const rules = await nextConfig.headers();
  return Object.fromEntries(rules[0].headers.map((h) => [h.key, h.value]));
};

describe('next.config.js のセキュリティヘッダ', () => {
  const original = process.env.ALLOW_INSECURE_HTTP;

  afterEach(() => {
    if (original === undefined) {
      delete process.env.ALLOW_INSECURE_HTTP;
    } else {
      process.env.ALLOW_INSECURE_HTTP = original;
    }
  });

  it('既定では upgrade-insecure-requests を付ける（本番は https 配信）', async () => {
    delete process.env.ALLOW_INSECURE_HTTP;

    const headers = await getHeaders();

    expect(headers['Content-Security-Policy']).toContain('upgrade-insecure-requests');
  });

  it('ALLOW_INSECURE_HTTP=1 のときだけ upgrade-insecure-requests を外す', async () => {
    process.env.ALLOW_INSECURE_HTTP = '1';

    const headers = await getHeaders();

    expect(headers['Content-Security-Policy']).not.toContain('upgrade-insecure-requests');
  });

  it('script-src にもしもの bundle.js の配信元を許可する', async () => {
    const csp = (await getHeaders())['Content-Security-Policy'];
    const scriptSrc = csp.split('; ').find((d) => d.startsWith('script-src'));

    expect(scriptSrc).toContain('https://dn.msmstatic.com');
  });

  it('1 以外の値では外さない（誤設定で本番の防御が落ちないこと）', async () => {
    process.env.ALLOW_INSECURE_HTTP = 'true';

    const headers = await getHeaders();

    expect(headers['Content-Security-Policy']).toContain('upgrade-insecure-requests');
  });

  it('upgrade-insecure-requests を外しても他の CSP ディレクティブは維持する', async () => {
    process.env.ALLOW_INSECURE_HTTP = '1';

    const csp = (await getHeaders())['Content-Security-Policy'];

    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
  });

  it('CSP 以外のセキュリティヘッダは環境によらず付与する', async () => {
    process.env.ALLOW_INSECURE_HTTP = '1';

    const headers = await getHeaders();

    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['Strict-Transport-Security']).toContain('max-age=63072000');
  });
});

describe('next.config.js のリダイレクト', () => {
  const oldHost = [{ type: 'host', value: 's1mlog\\.vercel\\.app' }];
  // 旧ドメインの転送は host 条件付き、消した記事の転送は host 条件なしで本番ドメインに効かせる
  const oldHostRules = async () => (await nextConfig.redirects()).filter((r) => r.has);
  const movedArticleRules = async () => (await nextConfig.redirects()).filter((r) => !r.has);

  it('旧ドメイン s1mlog.vercel.app のファイル・ページ・ルートを本番ドメインの最終 URL へ恒久リダイレクトすること', async () => {
    const rules = await oldHostRules();

    expect(rules).toEqual([
      {
        source: '/:file((?:[^/]+/)*[^/]+\\.\\w+)',
        has: oldHost,
        destination: 'https://www.s1msys.com/:file',
        permanent: true,
      },
      {
        source: '/:path+',
        has: oldHost,
        destination: 'https://www.s1msys.com/:path+/',
        permanent: true,
      },
      { source: '/', has: oldHost, destination: 'https://www.s1msys.com/', permanent: true },
    ]);
  });

  it('host 条件のドットがエスケープされ、似た名前のホストに当たらないこと', async () => {
    const rules = await oldHostRules();

    for (const rule of rules) {
      const matcher = new RegExp(`^${rule.has[0].value}$`);
      expect(matcher.test('s1mlog.vercel.app')).toBe(true);
      expect(matcher.test('s1mlogxvercelxapp')).toBe(false);
      expect(matcher.test('www.s1msys.com')).toBe(false);
    }
  });

  it('host 条件の無いリダイレクトは、消した記事の転送だけにすること（本番ドメイン自身がループしないこと）', async () => {
    const rules = await movedArticleRules();
    const sources = new Set(rules.map((r) => r.source));

    for (const rule of rules) {
      expect(rule.source).toMatch(/^\/articles\/[^/]+$/);
      expect(rule.destination).toMatch(/^\/articles\/[^/]+\/$/);
      expect(rule.permanent).toBe(true);
      // 転送先がさらに転送されると、転送の連鎖やループになる
      expect(sources.has(rule.destination.replace(/\/$/, ''))).toBe(false);
    }
  });

  it('削除した Karabiner の記事を cornix LP のレビューへ恒久リダイレクトすること', async () => {
    expect(await movedArticleRules()).toContainEqual({
      source: '/articles/miaipwidmp7o',
      destination: '/articles/6iemdw9i796/',
      permanent: true,
    });
  });
});

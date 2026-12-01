import { formatRichText, takeOutImage } from '../utils';

describe('formatRichText', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('空の文字列を処理できる', () => {
    expect(formatRichText('')).toBe('');
  });

  it('null など文字列以外は空文字を返す', () => {
    expect(formatRichText(null as any)).toBe('');
    expect(formatRichText(undefined as any)).toBe('');
  });

  it('プレーンテキストを内容を保ったまま返す', () => {
    const text = 'This is plain text';
    expect(formatRichText(text)).toContain(text);
  });

  describe('コードハイライト', () => {
    it('言語指定のコードブロックをハイライトする', () => {
      const html = `<pre><code class="language-javascript">const test = 'hello';</code></pre>`;
      const result = formatRichText(html);

      // 実際の highlight.js によって span が挿入される
      expect(result).toContain('hljs-keyword');
      expect(result).toContain('const');
    });

    it('言語指定なしのコードブロックは自動検出でハイライトする', () => {
      const html = `<pre><code>{"key": "value"}</code></pre>`;
      const result = formatRichText(html);

      expect(result).toContain('<span class="hljs-');
    });

    it('未登録の言語が指定された場合は警告を出して自動検出にフォールバックする', () => {
      const html = `<pre><code class="language-unknownlang">some code here</code></pre>`;
      const result = formatRichText(html);

      expect(console.warn).toHaveBeenCalledWith(
        'Error highlighting text with specific language:',
        expect.any(Error),
      );
      // 自動検出によるフォールバックで span が挿入されるため、テキスト断片の存在を確認する
      expect(result).toContain('some ');
      expect(result).toContain(' here');
    });

    it('複数のコードブロックをすべて処理する', () => {
      const html = [
        '<p>Some text</p>',
        `<pre><code class="language-typescript">const a: number = 1;</code></pre>`,
        '<p>More text</p>',
        `<pre><code class="language-python">def hello():\n    pass</code></pre>`,
      ].join('');
      const result = formatRichText(html);

      expect(result).toContain('hljs-keyword');
      expect(result).toContain('Some text');
      expect(result).toContain('More text');
    });

    it('HTMLエンティティを含むコードを壊さない', () => {
      const html = `<pre><code class="language-xml">&lt;div&gt;Hello&lt;/div&gt;</code></pre>`;
      const result = formatRichText(html);

      // タグとして解釈されず、エスケープされたまま残る
      expect(result).toContain('&lt;');
      expect(result).toContain('Hello');
    });
  });

  describe('サニタイズ（XSS 対策）', () => {
    it('script タグを除去する', () => {
      const html = '<p>本文</p><script>alert(document.cookie)</script>';
      const result = formatRichText(html);
      expect(result).toContain('本文');
      expect(result).not.toContain('<script');
      expect(result).not.toContain('alert(document.cookie)');
    });

    it('イベントハンドラ属性（onerror 等）を除去する', () => {
      const html = '<img src="x" onerror="alert(1)" alt="test">';
      const result = formatRichText(html);
      expect(result).toContain('<img');
      expect(result).not.toContain('onerror');
    });

    it('javascript: スキームのリンクを除去する', () => {
      const html = '<a href="javascript:alert(1)">クリック</a>';
      const result = formatRichText(html);
      expect(result).not.toContain('javascript:');
    });

    it('未許可ホストの iframe は src を除去して読み込ませない', () => {
      const html = '<iframe src="https://evil.example.com/x"></iframe>';
      const result = formatRichText(html);
      // 危険な src が残らない（空 iframe が残っても外部リソースは読み込まれない）
      expect(result).not.toContain('evil.example.com');
      expect(result).not.toMatch(/src=/);
    });

    it('許可ホスト（YouTube）の iframe は維持する', () => {
      const html = '<iframe src="https://www.youtube.com/embed/abc123" allowfullscreen></iframe>';
      const result = formatRichText(html);
      expect(result).toContain('<iframe');
      expect(result).toContain('www.youtube.com/embed/abc123');
    });

    it('正当な書式・コードブロック・見出し・表は温存する', () => {
      const html = [
        '<h2>見出し</h2>',
        '<p><strong>太字</strong>と<em>斜体</em></p>',
        '<ul><li>項目</li></ul>',
        '<table><tbody><tr><td>セル</td></tr></tbody></table>',
        '<pre><code class="language-javascript">const a = 1;</code></pre>',
      ].join('');
      const result = formatRichText(html);
      expect(result).toContain('<h2');
      expect(result).toContain('<strong>太字</strong>');
      expect(result).toContain('<em>斜体</em>');
      expect(result).toContain('<td>セル</td>');
      // code の language クラスが残りハイライトが効く
      expect(result).toContain('hljs-keyword');
    });
  });

  describe('アフィリエイトリンク', () => {
    it('アフィリエイトURLに rel="sponsored nofollow noopener" と target="_blank" を付与する', () => {
      const html = `<p><a href="https://amzn.to/abc123">商品リンク</a></p>`;
      const result = formatRichText(html);

      expect(result).toMatch(/rel="sponsored nofollow noopener"/);
      expect(result).toMatch(/target="_blank"/);
      expect(result).toMatch(/data-affiliate="true"/);
    });

    it('サブドメイン付きのアフィリエイトURLも判定できる', () => {
      const html = `<p><a href="https://www.amazon.co.jp/dp/B000000000">Amazon</a></p>`;
      const result = formatRichText(html);

      expect(result).toMatch(/rel="sponsored nofollow noopener"/);
    });

    it('既存の rel 属性とマージし、重複させない', () => {
      const html = `<p><a href="https://a8.net/xyz" rel="noopener">広告</a></p>`;
      const result = formatRichText(html);

      expect(result).toMatch(/rel="noopener sponsored nofollow"/);
    });

    it('既に target が指定されている場合は上書きしない', () => {
      const html = `<p><a href="https://amzn.to/abc" target="_self">リンク</a></p>`;
      const result = formatRichText(html);

      expect(result).toMatch(/target="_self"/);
    });

    it('アフィリエイト以外の外部リンクには何も付与しない', () => {
      const html = `<p><a href="https://example.com/page">通常リンク</a></p>`;
      const result = formatRichText(html);

      expect(result).not.toMatch(/rel=/);
      expect(result).not.toMatch(/data-affiliate/);
    });

    it('相対リンクには何も付与しない', () => {
      const html = `<p><a href="/articles/some-post">内部リンク</a></p>`;
      const result = formatRichText(html);

      expect(result).not.toMatch(/data-affiliate/);
    });
  });

  describe('本文の画像', () => {
    const base = 'https://images.microcms-assets.io/assets/abc/def/pic';

    it('microCMS の画像は webp 化し srcset / sizes / lazy を付ける', () => {
      const result = formatRichText(`<img src="${base}.png" width="1800" height="1350">`);

      expect(result).toContain(`src="${base}.png?fm=webp&amp;fit=max&amp;w=1600"`);
      expect(result).toContain(
        `srcset="${base}.png?fm=webp&amp;fit=max&amp;w=800 800w, ${base}.png?fm=webp&amp;fit=max&amp;w=1600 1600w"`,
      );
      expect(result).toContain('sizes="(max-width: 720px) 100vw, 720px"');
      expect(result).toContain('loading="lazy"');
      expect(result).toContain('decoding="async"');
      expect(result).toContain('width="1800"');
      expect(result).toContain('height="1350"');
    });

    it('元画像が 1600px 未満なら、その幅を上限の候補にする', () => {
      const result = formatRichText(`<img src="${base}.png" width="1200" height="900">`);

      expect(result).toContain(`src="${base}.png?fm=webp&amp;fit=max&amp;w=1200"`);
      expect(result).toContain(
        `srcset="${base}.png?fm=webp&amp;fit=max&amp;w=800 800w, ${base}.png?fm=webp&amp;fit=max&amp;w=1200 1200w"`,
      );
    });

    it('元画像が 800px 以下なら srcset を付けず、元の幅で webp 化する', () => {
      const result = formatRichText(`<img src="${base}.png" width="300" height="200">`);

      expect(result).toContain(`src="${base}.png?fm=webp&amp;fit=max&amp;w=300"`);
      expect(result).not.toContain('srcset');
      expect(result).not.toContain('sizes=');
    });

    it('width が無い画像は srcset を付けない（実寸が分からず縮んで表示されるため）', () => {
      const result = formatRichText(`<img src="${base}.png">`);

      expect(result).toContain(`src="${base}.png?fm=webp&amp;fit=max&amp;w=1600"`);
      expect(result).not.toContain('srcset');
    });

    it('クエリ付きの microCMS 画像は src を書き換えない', () => {
      const result = formatRichText(`<img src="${base}.png?w=300">`);

      expect(result).toContain(`src="${base}.png?w=300"`);
      expect(result).not.toContain('srcset');
      expect(result).toContain('loading="lazy"');
    });

    it('gif は変換せず lazy / async のみ付ける', () => {
      const result = formatRichText(`<img src="${base}.gif">`);

      expect(result).toContain(`src="${base}.gif"`);
      expect(result).not.toContain('srcset');
      expect(result).toContain('loading="lazy"');
      expect(result).toContain('decoding="async"');
    });

    it('外部ホストの画像は変換せず lazy / async のみ付ける', () => {
      const result = formatRichText('<img src="https://example.com/a.png">');

      expect(result).toContain('src="https://example.com/a.png"');
      expect(result).not.toContain('srcset');
      expect(result).toContain('loading="lazy"');
      expect(result).toContain('decoding="async"');
    });

    it('ファイル名の空白はエンコードし、srcset を壊さない', () => {
      const result = formatRichText(`<img src="${base} 1.png" width="1800">`);

      expect(result).toContain(
        `srcset="${base}%201.png?fm=webp&amp;fit=max&amp;w=800 800w, ${base}%201.png?fm=webp&amp;fit=max&amp;w=1600 1600w"`,
      );
    });

    it('既存の loading 属性は上書きしない', () => {
      const result = formatRichText(`<img src="${base}.png" loading="eager">`);

      expect(result).toContain('loading="eager"');
      expect(result).not.toContain('loading="lazy"');
    });
  });
});

describe('takeOutImage', () => {
  const cover = 'https://images.microcms-assets.io/assets/abc/def/hero.jpg';

  it('同じ画像を figure ごと外し、alt を返す', () => {
    const html = `<p>前</p><figure><img src="${cover}?w=800" alt="机の写真"><figcaption>説明</figcaption></figure><p>後</p>`;
    expect(takeOutImage(html, cover)).toEqual({ html: '<p>前</p><p>後</p>', alt: '机の写真' });
  });

  it('画像だけの段落は段落ごと外す', () => {
    const html = `<p><img src="${cover}" alt=""></p><p>後</p>`;
    expect(takeOutImage(html, cover).html).toBe('<p>後</p>');
  });

  it('文章と同じ段落にある画像は、画像だけ外す', () => {
    const html = `<p>文章<img src="${cover}" alt=""></p>`;
    expect(takeOutImage(html, cover).html).toBe('<p>文章</p>');
  });

  it('リンクで包んだ画像は、空のリンクと段落を残さない', () => {
    const html = `<p><a href="${cover}"><img src="${cover}" alt=""></a></p><p>後</p>`;
    expect(takeOutImage(html, cover).html).toBe('<p>後</p>');
  });

  it('同じ figure に別の画像が並んでいれば、figure と別の画像は残す', () => {
    const html = `<figure><img src="${cover}" alt="a"><img src="https://images.microcms-assets.io/assets/abc/def/other.jpg" alt="b"><figcaption>説明</figcaption></figure>`;
    const result = takeOutImage(html, cover);
    expect(result.html).toContain('other.jpg');
    expect(result.html).toContain('<figcaption>説明</figcaption>');
    expect(result.html).not.toContain('hero.jpg');
  });

  it('別の画像は残す', () => {
    const html = `<figure><img src="${cover}" alt="a"></figure><figure><img src="https://images.microcms-assets.io/assets/abc/def/other.jpg" alt="b"></figure>`;
    const result = takeOutImage(html, cover);
    expect(result.html).toContain('other.jpg');
    expect(result.html).not.toContain('hero.jpg');
  });

  it('同じ画像が 2 回あれば、最初の 1 枚だけ外す', () => {
    const html = `<figure><img src="${cover}" alt="最初"></figure><p>間</p><figure><img src="${cover}?w=400" alt="載せ直し"><figcaption>比較</figcaption></figure>`;
    expect(takeOutImage(html, cover)).toEqual({
      html: `<p>間</p><figure><img src="${cover}?w=400" alt="載せ直し"><figcaption>比較</figcaption></figure>`,
      alt: '最初',
    });
  });

  it('同じ画像が無ければ本文をそのまま返す', () => {
    const html = '<p>本文<br>改行</p>';
    expect(takeOutImage(html, cover)).toEqual({ html, alt: '' });
  });

  it('写真の URL が空なら何もしない', () => {
    const html = `<figure><img src="${cover}" alt="a"></figure>`;
    expect(takeOutImage(html, '')).toEqual({ html, alt: '' });
  });
});

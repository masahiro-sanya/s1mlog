import * as cheerio from 'cheerio';
import sanitizeHtml from 'sanitize-html';
// highlight.js はフルビルド（約190言語）を避け、ブログで使う言語のみ登録する
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import css from 'highlight.js/lib/languages/css';
import diff from 'highlight.js/lib/languages/diff';
import dockerfile from 'highlight.js/lib/languages/dockerfile';
import go from 'highlight.js/lib/languages/go';
import ini from 'highlight.js/lib/languages/ini';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import markdown from 'highlight.js/lib/languages/markdown';
import plaintext from 'highlight.js/lib/languages/plaintext';
import python from 'highlight.js/lib/languages/python';
import shell from 'highlight.js/lib/languages/shell';
import sql from 'highlight.js/lib/languages/sql';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import yaml from 'highlight.js/lib/languages/yaml';

hljs.registerLanguage('bash', bash);
hljs.registerLanguage('css', css);
hljs.registerLanguage('diff', diff);
hljs.registerLanguage('dockerfile', dockerfile);
hljs.registerLanguage('go', go);
hljs.registerLanguage('ini', ini); // toml も alias で対応
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('json', json);
hljs.registerLanguage('markdown', markdown);
hljs.registerLanguage('plaintext', plaintext);
hljs.registerLanguage('python', python);
hljs.registerLanguage('shell', shell);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('xml', xml); // html も alias で対応
hljs.registerLanguage('yaml', yaml);

// アフィリエイト判定対象のドメイン断片。判定はホスト名の含有チェックで行う（サブドメイン許容）
const AFFILIATE_HOST_PATTERNS = [
  'amzn.to',
  'amazon.co.jp',
  'amazon.com',
  'amazon.jp',
  'rakuten.co.jp',
  'rakuten.ne.jp',
  'a8.net',
  'px.a8.net',
  'valuecommerce.com',
  'mkt-valuecommerce.com',
  'moshimo.com',
  'af.moshimo.com',
  'linksynergy.com',
  'click.linksynergy.com',
  'iherb.com',
  'tcs-asp.net', // アクセストレード
  'felmat.net',
];

const MICROCMS_IMAGE_HOST = 'images.microcms-assets.io';

const isAffiliateUrl = (url: string): boolean => {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return AFFILIATE_HOST_PATTERNS.some((p) => host === p || host.endsWith(`.${p}`));
  } catch {
    return false;
  }
};

// iframe の埋め込みを許可するホスト（動画・スライド等の正規プロバイダのみ）
const ALLOWED_IFRAME_HOSTS = [
  'www.youtube.com',
  'youtube.com',
  'www.youtube-nocookie.com',
  'player.vimeo.com',
  'docs.google.com',
  'speakerdeck.com',
  'www.speakerdeck.com',
  'codepen.io',
  'platform.twitter.com',
  'www.slideshare.net',
  'codesandbox.io',
];

// CMS 本文（オーナー入力だが CMS 侵害・共同ライター・外部貼付を想定）をサニタイズする。
// script / on* ハンドラ / javascript: スキーム / 未許可ホストの iframe を除去し、
// 既存記事の構造（見出し・コードブロック・リンク・表・画像・許可 iframe）は温存する。
const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: sanitizeHtml.defaults.allowedTags.concat([
    'img',
    'h1',
    'h2',
    'figure',
    'figcaption',
    'picture',
    'source',
    'iframe',
    'span',
    'sup',
    'sub',
    'del',
    'ins',
    'u',
    's',
    'mark',
    'details',
    'summary',
    'section',
    'article',
    'video',
    'audio',
  ]),
  allowedAttributes: {
    '*': ['id', 'class', 'style'],
    a: ['href', 'name', 'target', 'rel'],
    img: ['src', 'srcset', 'sizes', 'alt', 'title', 'width', 'height', 'loading', 'decoding'],
    source: ['src', 'srcset', 'type', 'media', 'sizes'],
    iframe: [
      'src',
      'width',
      'height',
      'allow',
      'allowfullscreen',
      'frameborder',
      'loading',
      'title',
      'referrerpolicy',
    ],
    video: ['src', 'width', 'height', 'controls', 'poster', 'preload'],
    audio: ['src', 'controls', 'preload'],
    code: ['class'],
    ol: ['start', 'type'],
    td: ['colspan', 'rowspan'],
    th: ['colspan', 'rowspan', 'scope'],
  },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesByTag: { img: ['http', 'https', 'data'] },
  allowedIframeHostnames: ALLOWED_IFRAME_HOSTS,
  // style 属性は残すが、値をホワイトリストで制限し url(javascript:) 等を排除する
  allowedStyles: {
    '*': {
      'text-align': [/^(left|right|center|justify)$/],
      color: [/^#(0x)?[0-9a-f]+$/i, /^rgba?\([\d.,\s%]+\)$/i, /^[a-z-]+$/i],
      'background-color': [/^#(0x)?[0-9a-f]+$/i, /^rgba?\([\d.,\s%]+\)$/i, /^[a-z-]+$/i],
      'font-weight': [/^(bold|bolder|lighter|normal|\d+)$/i],
      'text-decoration': [/^[a-z-\s]+$/i],
    },
  },
};

// クエリと #fragment を除いた画像の場所。URL として読めないものは null
const imageLocation = (src: string): string | null => {
  try {
    const url = new URL(src);
    return `${url.origin}${url.pathname}`;
  } catch {
    return null;
  }
};

// 文字も、source・br 以外の要素も入っていない箱か
const isEmptyBox = ($box: ReturnType<cheerio.CheerioAPI>): boolean =>
  !$box.text().trim() && $box.children().not('source, br').length === 0;

/**
 * 記事の上に出す写真と同じ画像を、本文の最初の 1 枚だけ外す（同じ写真が 2 回続けて出ないようにする）
 * 2 枚目以降は、筆者が意図して載せ直したものとして残す
 * @param richText - リッチテキスト文字列
 * @param imageUrl - 記事の上に出す写真の URL
 * @returns 外したあとの本文と、外した画像の alt（本文に無ければ本文はそのまま、alt は空）
 */
export const takeOutImage = (richText: string, imageUrl: string): { html: string; alt: string } => {
  const target = imageLocation(imageUrl);
  if (!richText || typeof richText !== 'string' || !target) return { html: richText, alt: '' };

  try {
    const $ = cheerio.load(richText, null, false);
    const same = $('img').filter((_, elm) => imageLocation($(elm).attr('src') || '') === target);
    if (same.length === 0) return { html: richText, alt: '' };

    const $img = same.first();
    const alt = $img.attr('alt') || '';
    // figure は、ほかの画像を含まないときだけ説明文ごと外す（並べた別の画像を巻き込まない）
    const $figure = $img.closest('figure');
    if ($figure.length > 0 && $figure.find('img').length === 1) {
      $figure.remove();
      return { html: $.html(), alt };
    }
    // 画像を外して空になった箱（リンク・picture・段落）は、内側から順に一緒に外す
    let $box = $img.parent();
    $img.remove();
    while ($box.is('a, picture, p') && isEmptyBox($box)) {
      const $outer = $box.parent();
      $box.remove();
      $box = $outer;
    }
    return { html: $.html(), alt };
  } catch (error) {
    console.error('Error taking out image from rich text:', error);
    return { html: richText, alt: '' };
  }
};

type Shop = 'amazon' | 'rakuten' | 'yahoo' | 'official';

// ボタンの並び順と文言
const SHOP_ORDER: Shop[] = ['amazon', 'rakuten', 'yahoo', 'official'];
const SHOP_LABEL: Record<Shop, string> = {
  amazon: 'Amazon で見る',
  rakuten: '楽天市場で見る',
  yahoo: 'Yahoo!ショッピングで見る',
  official: '公式サイトで見る',
};

const hostToShop = (host: string): Shop => {
  const h = host.toLowerCase();
  const is = (d: string) => h === d || h.endsWith(`.${d}`);
  if (is('amazon.co.jp') || is('amazon.com') || is('amazon.jp') || is('amzn.to')) return 'amazon';
  if (is('rakuten.co.jp') || is('rakuten.ne.jp')) return 'rakuten';
  if (is('shopping.yahoo.co.jp')) return 'yahoo';
  return 'official';
};

// ASP のリダイレクト URL で、飛び先の URL が入るクエリ名
// （もしも: url / バリューコマース: vc_url / A8: a8ejpredirect / リンクシェア: murl）
const REDIRECT_PARAMS = ['url', 'vc_url', 'a8ejpredirect', 'murl'];

// リンク先 URL から店を判定する。ASP のリダイレクトは飛び先の URL で判定する
const detectShop = (href: string): Shop => {
  try {
    const url = new URL(href);
    if (isAffiliateUrl(href)) {
      for (const key of REDIRECT_PARAMS) {
        const target = url.searchParams.get(key);
        if (!target) continue;
        try {
          return hostToShop(new URL(target).hostname);
        } catch {
          // 飛び先が URL として読めなければ次の候補を見る
        }
      }
    }
    return hostToShop(url.hostname);
  } catch {
    return 'official';
  }
};

const isShopName = (s: string): boolean =>
  /^(Amazon(\.co\.jp)?|楽天市場|楽天|Yahoo!?\s*ショッピング)$/i.test(s) || s.includes('公式');

// 末尾の全角括弧の中身が店名のときだけ括弧を外す
const productNameOf = (label: string): string => {
  const text = label.trim();
  const m = text.match(/^(.*)（([^（）]*)）$/s);
  if (m && m[1].trim() && isShopName(m[2].trim())) return m[1].trim();
  return text;
};

type ProductLink = { name: string; href: string; shop: Shop; rel: string[] };

// 「▶ 製品を見る」とリンクだけの blockquote なら、そのリンクを返す。対象外なら null
const collectProductLinks = (
  $: cheerio.CheerioAPI,
  $bq: ReturnType<cheerio.CheerioAPI>,
): ProductLink[] | null => {
  const $children = $bq.children();
  if ($children.length !== 1 || !$children.first().is('p')) return null;
  const $p = $children.first();
  // blockquote 直下に文字が混ざっていたら対象外
  const stray = $bq
    .contents()
    .filter((_i, n) => n !== $p[0] && !(n.type === 'text' && !$(n).text().trim()));
  if (stray.length > 0) return null;

  const nodes = $p.contents().toArray();
  const first = nodes.find((n) => !(n.type === 'text' && !$(n).text().trim()));
  if (!first || first.type !== 'tag' || first.name !== 'strong') return null;
  // ▶ の後ろに絵文字/文字の異体字セレクタ（U+FE0E / U+FE0F）が付くことがある
  if (!/^(▶[\uFE0E\uFE0F]?)?\s*製品を見る$/.test($(first).text().trim())) return null;

  const items: ProductLink[] = [];
  for (const node of nodes) {
    if (node === first) continue;
    if (node.type === 'text') {
      if (
        $(node)
          .text()
          .replace(/[・\s]/g, '') !== ''
      )
        return null;
      continue;
    }
    if (node.type !== 'tag') return null;
    if (node.name === 'br') continue;
    if (node.name !== 'a') return null;
    const href = $(node).attr('href') || '';
    const name = productNameOf($(node).text());
    if (!/^https?:\/\//i.test(href) || !name) return null;
    // 筆者が付けた rel（sponsored 等）は引き継ぐ
    const rel = ($(node).attr('rel') || '').split(/\s+/).filter(Boolean);
    items.push({ name, href, shop: detectShop(href), rel });
  }
  return items.length > 0 ? items : null;
};

/**
 * 「▶ 製品を見る」だけの引用ブロックを、商品名と購入ボタンの箱に置き換える
 * 対象外（ほかの文章を含む・リンクが 0 本）の blockquote はそのまま残す
 */
const convertProductBoxes = ($: cheerio.CheerioAPI): void => {
  $('blockquote').each((_, bq) => {
    const $bq = $(bq);
    const items = collectProductLinks($, $bq);
    if (!items) return;

    // 商品名ごとに出現順でグループ化
    const groups = new Map<string, ProductLink[]>();
    for (const item of items) {
      const list = groups.get(item.name) ?? [];
      list.push(item);
      groups.set(item.name, list);
    }

    const $boxes = $('<div></div>');
    groups.forEach((list, name) => {
      const $box = $('<div class="product-box"></div>');
      $box.append($('<p class="product-box__name"></p>').text(name));
      const $buttons = $('<div class="product-box__buttons"></div>');
      [...list]
        .sort((a, b) => SHOP_ORDER.indexOf(a.shop) - SHOP_ORDER.indexOf(b.shop))
        .forEach((item) => {
          const rel = Array.from(new Set([...item.rel, 'noopener', 'noreferrer']));
          $buttons.append(
            $('<a></a>')
              .addClass(`product-box__button product-box__button--${item.shop}`)
              .attr('href', item.href)
              .attr('target', '_blank')
              .attr('rel', rel.join(' '))
              .text(SHOP_LABEL[item.shop]),
          );
        });
      $box.append($buttons);
      $boxes.append($box);
    });
    $bq.replaceWith($boxes.contents());
  });
};

const EASY_LINK_START = '<!-- START MoshimoAffiliateEasyLink -->';
const EASY_LINK_END = '<!-- MoshimoAffiliateEasyLink END -->';
// かんたんリンクの script の前半（bundle.js を読むローダー）。空白を除いた形で完全一致を求める
// もしも側で版（?20220329）が変わると変換されずコードブロックのまま出るので、そのときはここを更新する
const EASY_LINK_LOADER =
  '(function(b,c,f,g,a,d,e){b.MoshimoAffiliateObject=a;' +
  'b[a]=b[a]||function(){arguments.currentScript=c.currentScript' +
  '||c.scripts[c.scripts.length-2];(b[a].q=b[a].q||[]).push(arguments)};' +
  'c.getElementById(a)||(d=c.createElement(f),d.src=g,' +
  'd.id=a,e=c.getElementsByTagName("body")[0],e.appendChild(d))})' +
  '(window,document,"script","//dn.msmstatic.com/site/cardlink/bundle.js?20220329","msmaflink");';

// JSON のどこかに javascript: / vbscript: / data: で始まる文字列があれば true
// （ブラウザは URL のタブ・改行・制御文字を無視して読むので、それらを除いてから見る）
const hasScriptUrl = (value: unknown): boolean => {
  if (typeof value === 'string') {
    return /^(javascript|vbscript|data):/i.test(value.replace(/[\u0000- ]/g, ''));
  }
  if (Array.isArray(value)) return value.some(hasScriptUrl);
  if (value && typeof value === 'object') return Object.values(value).some(hasScriptUrl);
  return false;
};

/**
 * もしもアフィリエイトの「かんたんリンク」のコードなら、START〜END の文字列をそのまま返す。違えば null
 * 規約でコードの改変が禁止されているため、返す文字列は 1 文字も変えない
 */
const extractEasyLink = (rawText: string): string | null => {
  const code = rawText.trim();
  if (!code.startsWith(EASY_LINK_START) || !code.endsWith(EASY_LINK_END)) return null;

  const $c = cheerio.load(code, null, false);
  // 先頭から順に コメント / script / div / コメント だけを許す（空白の文字は無視）
  const nodes = $c
    .root()
    .contents()
    .toArray()
    .filter((n) => !(n.type === 'text' && !$c(n).text().trim()));
  if (nodes.length !== 4) return null;
  const [startNode, scriptNode, divNode, endNode] = nodes;
  if (startNode.type !== 'comment' || endNode.type !== 'comment') return null;
  if (scriptNode.type !== 'script' || divNode.type !== 'tag' || divNode.name !== 'div') return null;

  // script は src なし・type="text/javascript" 以外の属性なし
  const scriptAttrs = Object.keys(scriptNode.attribs ?? {});
  if (scriptAttrs.some((a) => a !== 'type')) return null;
  if (scriptNode.attribs.type !== undefined && scriptNode.attribs.type !== 'text/javascript') {
    return null;
  }
  const script = $c(scriptNode).text();

  // script は「ローダー（固定の文字列）＋ msmaflink({JSON});」だけ。JSON 以外の場所にコードを足せない
  if (script.split('msmaflink(').length !== 2) return null;
  const callStart = script.indexOf('msmaflink(');
  if (script.slice(0, callStart).replace(/\s+/g, '') !== EASY_LINK_LOADER) return null;
  const call = script.slice(callStart).match(/^msmaflink\((\{[\s\S]*\})\);\s*$/);
  if (!call) return null;
  let data: unknown;
  try {
    data = JSON.parse(call[1]);
  } catch {
    return null;
  }
  // bundle.js は JSON の URL をそのまま a の href に入れるので、javascript: などを弾く
  if (hasScriptUrl(data)) return null;
  const eid = (data as { eid?: unknown } | null)?.eid;
  if (typeof eid !== 'string' || !/^[A-Za-z0-9]+$/.test(eid)) return null;

  // div は id だけを持ち、中は文字だけ
  const divAttrs = Object.keys(divNode.attribs ?? {});
  if (divAttrs.length !== 1 || divNode.attribs.id !== `msmaflink-${eid}`) return null;
  if ($c(divNode).children().length > 0) return null;

  return code;
};

/**
 * コードブロックに貼られた「かんたんリンク」を、ブラウザで実行させる印の div に置き換える
 * 対象外のコードブロックはそのまま残す
 */
const convertEasyLinks = ($: cheerio.CheerioAPI): void => {
  $('pre').each((_, pre) => {
    const $pre = $(pre);
    const code = extractEasyLink($pre.text());
    if (code === null) return;

    // data-filename 付きの div で包まれているときは、包む要素ごと置き換える
    let $target = $pre;
    const $parent = $pre.parent();
    if (
      $parent.is('div') &&
      $parent.children().length === 1 &&
      !$parent.contents().filter((_i, n) => n.type === 'text' && !!$(n).text().trim()).length
    ) {
      $target = $parent;
    }
    $target.replaceWith($('<div class="easy-link"></div>').attr('data-easy-link', code));
  });
};

const HEADING_SELECTOR = 'h1, h2, h3, h4, h5, h6';

/**
 * 本文に h1 があれば、使っている見出しの段を詰めて h2 から振り直す
 * （ページの h1 は記事タイトル。目次は h2・h3 だけを拾うので、古い記事の h1 と h3 だけの本文は目次から漏れていた）
 * h1 が無い本文は変えない
 */
const normalizeHeadings = ($: cheerio.CheerioAPI): void => {
  if ($('h1').length === 0) return;
  const headings = $(HEADING_SELECTOR).toArray();
  const used = Array.from(new Set(headings.map((el) => Number(el.name.slice(1))))).sort(
    (a, b) => a - b,
  );
  headings.forEach((el) => {
    const rank = used.indexOf(Number(el.name.slice(1)));
    el.name = `h${Math.min(rank + 2, 6)}`;
  });
};

// 本文に書かれたこのサイトへのリンクとみなすホスト
const SITE_HOSTS = ['www.s1msys.com', 's1msys.com'];

/**
 * 本文に書かれたこのサイトへのリンクを、同じタブで開く末尾 / 付きのパスに直す
 * （/ 無しの URL は trailingSlash の転送を 1 回挟み、新しいタブで開くと戻るボタンで記事に戻れない）
 * 拡張子のあるファイル（/feed.xml 等）には / を足さない
 */
const normalizeSiteLinks = ($: cheerio.CheerioAPI): void => {
  $('a[href]').each((_, elm) => {
    const $a = $(elm);
    const href = $a.attr('href') || '';
    // 大文字のスキーム（HTTPS://）とスキーム無し（//www.s1msys.com/…）も拾う
    if (!/^(https?:)?\/\//i.test(href)) return;
    let url: URL;
    try {
      url = new URL(href, 'https://www.s1msys.com');
    } catch {
      return;
    }
    // ポート付きは本番のページではないので触らない（パスにするとポートが落ちる）
    if (!SITE_HOSTS.includes(url.hostname) || url.port !== '') return;
    const last = url.pathname.split('/').pop() || '';
    const path =
      url.pathname.endsWith('/') || last.includes('.') ? url.pathname : `${url.pathname}/`;
    $a.attr('href', `${path}${url.search}${url.hash}`);
    $a.removeAttr('target');
    const rel = ($a.attr('rel') || '')
      .split(/\s+/)
      .filter((r) => r && r !== 'noopener' && r !== 'noreferrer');
    if (rel.length > 0) $a.attr('rel', rel.join(' '));
    else $a.removeAttr('rel');
  });
};

/**
 * リッチテキストをHTML形式にフォーマットする
 * @param richText - リッチテキスト文字列
 * @returns フォーマット済みのHTML文字列
 */
export const formatRichText = (richText: string): string => {
  if (!richText || typeof richText !== 'string') return ''; // `richText`が文字列でない場合のチェック

  try {
    // まず危険なマークアップを除去してから整形する（XSS の主防御）
    const sanitized = sanitizeHtml(richText, SANITIZE_OPTIONS);
    const $ = cheerio.load(sanitized); // Cheerioインスタンスを生成

    normalizeHeadings($);

    /**
     * ハイライト処理を適用
     * @param text - 対象コード文字列
     * @param lang - 使用言語クラス
     * @returns ハイライト済みのHTML文字列
     */
    const highlight = (text: string, lang?: string): string => {
      if (!text) return ''; // テキストが空の場合は何もしない
      if (!lang) return hljs.highlightAuto(text).value; // 言語が指定されていない場合は登録済み言語から自動検出

      try {
        return hljs.highlight(text, { language: lang.replace(/^language-/, '') }).value;
      } catch (e) {
        console.warn('Error highlighting text with specific language:', e);
        return hljs.highlightAuto(text).value; // 未登録言語などのエラー時は自動検出
      }
    };

    // かんたんリンクのコードブロックは、ハイライトより前に印の div へ置き換える
    convertEasyLinks($);

    // `<pre><code>` 内のコードブロックにハイライト処理を適用
    $('pre code').each((_, elm) => {
      const lang = $(elm).attr('class');
      const res = highlight($(elm).text(), lang);
      $(elm).html(res);
    });

    // 「▶ 製品を見る」の引用ブロックを商品の箱にする（アフィリエイト処理より前に行う）
    convertProductBoxes($);

    // アフィリエイト・広告系の外部リンクに rel="sponsored nofollow noopener" を自動付与し、
    // target="_blank" も併せて付ける（景表法ステマ規制 / Google ガイドライン対応）
    $('a[href^="http"]').each((_, elm) => {
      const $a = $(elm);
      const href = $a.attr('href') || '';
      if (!isAffiliateUrl(href)) return;
      const existingRel = ($a.attr('rel') || '').split(/\s+/).filter(Boolean);
      const merged = Array.from(new Set([...existingRel, 'sponsored', 'nofollow', 'noopener']));
      $a.attr('rel', merged.join(' '));
      if (!$a.attr('target')) $a.attr('target', '_blank');
      $a.attr('data-affiliate', 'true');
    });

    // このサイトへのリンクは同じタブで開くパスに直す（商品の箱は http で始まるリンクだけを拾うので、その後で行う）
    normalizeSiteLinks($);

    // 本文の画像: 遅延読み込み・非同期デコード。microCMS 配信の静止画は webp + srcset に最適化する
    // （sizes は本文幅 --content-max: 720px = app/globals.css に合わせる）
    $('img').each((_, elm) => {
      const $img = $(elm);
      if (!$img.attr('loading')) $img.attr('loading', 'lazy');
      if (!$img.attr('decoding')) $img.attr('decoding', 'async');

      const src = $img.attr('src') || '';
      if ($img.attr('srcset') || src.includes('?')) return;
      let url: URL;
      try {
        url = new URL(src);
      } catch {
        return;
      }
      if (url.hostname !== MICROCMS_IMAGE_HOST || /\.(gif|svg)$/i.test(url.pathname)) return;
      // 生の src ではなく正規化した URL を使う（空白が残ると srcset の区切りと誤読され、
      // #fragment の後ろにクエリを足すと変換パラメータが効かない）
      const webp = (w: number) => `${url.origin}${url.pathname}?fm=webp&fit=max&w=${w}`;
      // fit=max は拡大しないので、幅記述子は元画像の width 以下に限る。
      // width が分からない画像に 1600w と宣言すると、小さい画像が縮んで表示されるため srcset を付けない。
      const width = Number($img.attr('width'));
      const top = Number.isFinite(width) && width > 0 ? Math.min(width, 1600) : 1600;
      $img.attr('src', webp(top));
      if (Number.isFinite(width) && width > 800) {
        $img.attr('srcset', `${webp(800)} 800w, ${webp(top)} ${top}w`);
        $img.attr('sizes', '(max-width: 720px) 100vw, 720px');
      }
    });

    return $.html(); // 変更されたHTMLを返す
  } catch (error) {
    console.error('Error formatting rich text:', error); // エラーをログに出力
    return ''; // エラー時は空文字を返す
  }
};

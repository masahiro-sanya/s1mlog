import Link from 'next/link';
import { formatRichText, takeOutImage } from '@/libs/utils';
import { buildTocHtml } from '@/libs/toc';
import { type Article } from '@/libs/microcms';
import { ADSENSE_SLOTS } from '@/constants';
import { fitSize, resizeUrl } from '@/libs/image';
import PublishedDate from '../Date';
import TableOfContents from '../TableOfContents';
import 'highlight.js/styles/hybrid.css';
import AdSlot from '../AdSlot';
import PRDisclosure from '../PRDisclosure';
import EasyLink from '../EasyLink';
import styles from './index.module.css';

type Props = {
  data: Article;
  // 題名の上に出すパンくず
  breadcrumb?: React.ReactNode;
};

const AD_SLOT_ARTICLE_TOP = ADSENSE_SLOTS.articleTop;
const AD_SLOT_ARTICLE_MID = ADSENSE_SLOTS.articleMid;
const AD_SLOT_ARTICLE_BOTTOM = ADSENSE_SLOTS.articleBottom;

// 記事の上に出す写真の枠。横長の写真は幅、縦長の写真は高さで収まる
const COVER_MAX_WIDTH = 960;
const COVER_MAX_HEIGHT = 540;

export default function Article({ data, breadcrumb }: Props) {
  const cover = data.cover?.url;
  const coverSize = fitSize(
    data.cover?.width,
    data.cover?.height,
    COVER_MAX_WIDTH,
    COVER_MAX_HEIGHT,
  );
  // 上に出す写真と同じ画像が本文にもあれば、最初の 1 枚を本文から外し、その alt を上の写真に付ける
  const { html: content, alt: coverAlt } = takeOutImage(data.content || '', cover || '');
  const formattedContent = content ? formatRichText(content) : '';
  const { headings, firstHalfHtml, secondHalfHtml } = buildTocHtml(formattedContent);
  const isSplit = Boolean(firstHalfHtml);
  const tags = data.tags || [];

  return (
    <article className={styles.main}>
      <header className={styles.head}>
        {breadcrumb}
        <h1 className={styles.title}>{data.title || 'Untitled'}</h1>
        <div className={styles.meta}>
          <PublishedDate date={data.publishedAt || data.createdAt || new Date().toISOString()} />
          {tags.length > 0 && (
            <ul className={styles.labels}>
              {tags.map((tag) => (
                <li key={tag.id}>
                  <Link href={`/tags/${tag.id}`} className={styles.label}>
                    {tag.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </header>
      {/* 写真（cover）は切り抜かず、元の縦横比のまま枠に収めて出す。無い記事は題名の下がそのまま本文になる */}
      {cover && (
        <picture>
          <img
            src={resizeUrl(cover, 960)}
            srcSet={`${resizeUrl(cover, 640)} 640w, ${resizeUrl(cover, 960)} 960w, ${resizeUrl(cover, 1920)} 1920w`}
            sizes={`(max-width: ${coverSize.width}px) 100vw, ${coverSize.width}px`}
            alt={coverAlt}
            className={styles.cover}
            fetchPriority="high"
            width={coverSize.width}
            height={coverSize.height}
          />
        </picture>
      )}
      <div className={styles.body}>
        <PRDisclosure />
        <TableOfContents headings={headings} />
        {AD_SLOT_ARTICLE_TOP && (
          <div className={styles.adSlot}>
            <AdSlot slot={AD_SLOT_ARTICLE_TOP} format="auto" />
          </div>
        )}
        {isSplit ? (
          <>
            <div className={styles.content} dangerouslySetInnerHTML={{ __html: firstHalfHtml }} />
            {AD_SLOT_ARTICLE_MID && (
              <div className={styles.adSlot}>
                <AdSlot slot={AD_SLOT_ARTICLE_MID} format="fluid" layout="in-article" />
              </div>
            )}
            <div className={styles.content} dangerouslySetInnerHTML={{ __html: secondHalfHtml }} />
          </>
        ) : (
          <div className={styles.content} dangerouslySetInnerHTML={{ __html: secondHalfHtml }} />
        )}
        <EasyLink />
        {AD_SLOT_ARTICLE_BOTTOM && (
          <div className={styles.adSlot}>
            <AdSlot slot={AD_SLOT_ARTICLE_BOTTOM} format="auto" />
          </div>
        )}
      </div>
    </article>
  );
}

import Link from 'next/link';
import { Article } from '@/libs/microcms';
import CoverPicture from '../CoverPicture';
import PublishedDate from '../Date';
import styles from './index.module.css';

type Props = {
  article: Article;
};

// 一覧の一番上に大きく置く、最新の 1 本
export default function FeaturedArticle({ article }: Props) {
  const cover = article.cover?.url;
  const tag = article.tags?.[0];
  return (
    <article className={styles.hero}>
      <Link
        href={`/articles/${article.id}`}
        className={`${styles.link} ${cover ? '' : styles.noCover}`}
      >
        {cover && (
          <>
            <CoverPicture url={cover} className={styles.image} />
            <span className={styles.mask} aria-hidden="true" />
          </>
        )}
        <div className={styles.text}>
          <p className={styles.label}>{tag ? `LATEST ・ ${tag.name}` : 'LATEST'}</p>
          <h2 className={styles.title}>{article.title}</h2>
          <PublishedDate date={article.publishedAt || article.createdAt} />
        </div>
      </Link>
    </article>
  );
}

import Link from 'next/link';
import { Article } from '@/libs/microcms';
import { cropUrl } from '@/libs/image';
import PublishedDate from '../Date';
import styles from './index.module.css';

type Props = {
  article: Article;
  priority?: boolean;
};

export default function ArticleListItem({ article, priority = false }: Props) {
  const cover = article.cover?.url;
  // 題名の上に出すのは先頭のタグ 1 個だけ。カードの文字を増やさないため
  const tag = article.tags?.[0];
  return (
    <li className={styles.item}>
      <Link href={`/articles/${article.id}`} className={styles.card}>
        {/* 写真が無い記事は、同じ形の黒いカードに題名だけを載せる */}
        {cover && (
          <>
            <picture>
              <source
                srcSet={`${cropUrl(cover, 400, 300)} 400w, ${cropUrl(cover, 800, 600)} 800w, ${cropUrl(cover, 1200, 900)} 1200w`}
                sizes="(max-width: 640px) 100vw, (max-width: 960px) 50vw, 360px"
              />
              <img
                src={cropUrl(cover, 800, 600)}
                alt=""
                className={styles.image}
                loading={priority ? 'eager' : 'lazy'}
                fetchPriority={priority ? 'high' : undefined}
                decoding="async"
                width={800}
                height={600}
              />
            </picture>
            <span className={styles.mask} aria-hidden="true" />
          </>
        )}
        <span className={styles.text}>
          {tag && <span className={styles.label}>{tag.name}</span>}
          <span className={styles.title}>{article.title}</span>
          <PublishedDate date={article.publishedAt || article.createdAt} />
        </span>
      </Link>
    </li>
  );
}

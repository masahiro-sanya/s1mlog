import { type Article, getList, LIST_FIELDS } from '@/libs/microcms';
import ArticleListItem from '../ArticleListItem';
import SectionHeading from '../SectionHeading';
import styles from './index.module.css';

type Props = {
  current: Article;
  limit?: number;
};

export default async function RelatedArticles({ current, limit = 3 }: Props) {
  const tagIds = (current.tags || []).map((t) => t.id);
  if (tagIds.length === 0) return null;

  const filters = tagIds.map((id) => `tags[contains]${id}`).join('[or]');
  const data = await getList({ limit: limit + 1, filters, fields: LIST_FIELDS });
  const related = (data.contents || []).filter((a) => a.id !== current.id).slice(0, limit);

  if (related.length === 0) return null;

  return (
    <aside className={styles.wrap} aria-label="関連記事">
      <SectionHeading title="関連記事" sub="RELATED" />
      {/* 一覧と同じカードで並べる */}
      <ul className={styles.list}>
        {related.map((article) => (
          <ArticleListItem key={article.id} article={article} />
        ))}
      </ul>
    </aside>
  );
}

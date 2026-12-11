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

  // 指定した「次に読む記事」を指定順に先頭へ。下書き・取得失敗で欠けた分は落とす
  const nextIds = [
    ...new Set(
      (current.nextReads || [])
        .map((a) => a?.id)
        .filter((id): id is string => Boolean(id) && id !== current.id),
    ),
  ];
  let picked: Article[] = [];
  if (nextIds.length > 0) {
    const data = await getList({
      ids: nextIds.join(','),
      limit: nextIds.length,
      fields: LIST_FIELDS,
    });
    const byId = new Map((data.contents || []).map((a) => [a.id, a]));
    picked = nextIds
      .map((id) => byId.get(id))
      .filter((a): a is Article => a !== undefined)
      .slice(0, limit);
  }

  // 足りない分は、タグが重なる新しい順で埋める
  let filled: Article[] = [];
  if (tagIds.length > 0 && picked.length < limit) {
    const filters = tagIds.map((id) => `tags[contains]${id}`).join('[or]');
    const data = await getList({
      // 自分と指定分が混ざっても埋まる件数（limit - picked.length 本 + 自分 1 + 指定分 picked.length 本）
      limit: limit + 1,
      filters,
      fields: LIST_FIELDS,
    });
    const taken = new Set([current.id, ...picked.map((a) => a.id)]);
    filled = (data.contents || []).filter((a) => !taken.has(a.id)).slice(0, limit - picked.length);
  }
  const related = [...picked, ...filled];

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

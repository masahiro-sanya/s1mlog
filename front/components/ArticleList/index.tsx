import { Article } from '@/libs/microcms';
import ArticleListItem from '../ArticleListItem';
import FeaturedArticle from '../FeaturedArticle';
import SectionHeading from '../SectionHeading';
import styles from './index.module.css';

type Props = {
  articles?: Article[];
  // true のとき、先頭の 1 本を大きく置き、残りをカードで並べる（トップの 1 ページ目だけ）
  featured?: boolean;
};

export default function ArticleList({ articles, featured = false }: Props) {
  if (!articles) {
    return null;
  }
  if (articles.length === 0) {
    return <p className={styles.empty}>記事がありません。</p>;
  }
  const lead = featured ? articles[0] : null;
  const cards = featured ? articles.slice(1) : articles;
  return (
    <>
      {lead && <FeaturedArticle article={lead} />}
      {lead && cards.length > 0 && <SectionHeading title="記事一覧" sub="ARTICLES" />}
      {cards.length > 0 && (
        <ul className={styles.grid}>
          {cards.map((article, index) => (
            // 大きい 1 本が無い一覧では、先頭のカードの写真を先に読み込む
            <ArticleListItem
              key={article.id}
              article={article}
              priority={!featured && index === 0}
            />
          ))}
        </ul>
      )}
    </>
  );
}

import { Suspense } from 'react';
import Link from 'next/link';
import { Tag } from '@/libs/microcms';
import SearchField from '../SearchField';
import searchStyles from '../SearchField/index.module.css';
import styles from './index.module.css';

type Props = {
  tags?: Tag[];
};

export default function Header({ tags = [] }: Props) {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.logo} aria-label="s1mlog">
          s1mlog
        </Link>
        {tags.length > 0 && (
          <nav className={styles.nav} aria-label="タグ">
            <ul className={styles.tags}>
              {tags.map((tag) => (
                <li key={tag.id}>
                  <Link href={`/tags/${tag.id}`} className={styles.tag}>
                    {tag.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <div className={styles.search}>
          {/* SearchField は useSearchParams を読むので、Suspense で囲んでページ全体を静的なまま保つ */}
          <Suspense
            fallback={
              <input
                type="search"
                aria-label="記事を検索"
                placeholder="Search..."
                className={searchStyles.search}
                disabled
              />
            }
          >
            <SearchField />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

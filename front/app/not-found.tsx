import type { Metadata } from 'next';
import styles from './not-found.module.css';

// 題名がサイト名だけだと、GA でトップページと見分けられない。
// robots はレイアウトの index, follow を引き継がないよう上書きする
export const metadata: Metadata = {
  title: 'ページが見つかりませんでした',
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <div className={styles.container}>
      <dl>
        <dt className={styles.title}>404</dt>
        <dd className={styles.text}>ページが見つかりませんでした</dd>
      </dl>
    </div>
  );
}

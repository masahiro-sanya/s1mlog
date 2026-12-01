import styles from './loading.module.css';

// 記事一覧のカードに合わせたスケルトン。件数は見た目のつなぎなので固定値でよい（3 列で 2 段）。
const SKELETON_COUNT = 6;

export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="読み込み中">
      <ul className={styles.list}>
        {Array.from({ length: SKELETON_COUNT }, (_, i) => (
          <li key={i} className={`${styles.item} ${styles.shimmer}`} />
        ))}
      </ul>
    </div>
  );
}

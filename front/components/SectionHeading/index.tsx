import styles from './index.module.css';

type Props = {
  title: string;
  // 題名の横に小さく添える英語
  sub: string;
};

// 一覧の区切りに置く見出し
export default function SectionHeading({ title, sub }: Props) {
  return (
    <h2 className={styles.heading}>
      {title}
      <span className={styles.sub} aria-hidden="true">
        {sub}
      </span>
    </h2>
  );
}

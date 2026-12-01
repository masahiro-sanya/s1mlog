import { formatDate } from '@/libs/date';
import styles from './index.module.css';

type Props = {
  date: string;
};

export default function PublishedDate({ date }: Props) {
  return (
    <time className={styles.date} dateTime={date}>
      {formatDate(date)}
    </time>
  );
}

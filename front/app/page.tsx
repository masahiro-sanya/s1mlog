import type { Metadata } from 'next';
import { getList, LIST_FIELDS } from '@/libs/microcms';
import { LIMIT } from '@/constants';
import Pagination from '@/components/Pagination';
import ArticleList from '@/components/ArticleList';

export const revalidate = 60;

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

export default async function Page() {
  const data = await getList({
    limit: LIMIT,
    fields: LIST_FIELDS,
  });
  return (
    <>
      <ArticleList articles={data.contents} featured />
      <Pagination totalCount={data.totalCount} />
    </>
  );
}

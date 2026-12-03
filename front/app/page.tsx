import type { Metadata } from 'next';
import { getList, getPinnedArticle, LIST_FIELDS } from '@/libs/microcms';
import { LIMIT, SITE_DESCRIPTION, SITE_NAME } from '@/constants';
import Pagination from '@/components/Pagination';
import ArticleList from '@/components/ArticleList';

export const revalidate = 60;

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

export default async function Page() {
  const [data, pinned] = await Promise.all([
    getList({
      limit: LIMIT,
      fields: LIST_FIELDS,
    }),
    getPinnedArticle(),
  ]);
  return (
    <>
      <h1 className="visually-hidden">
        {SITE_NAME}：{SITE_DESCRIPTION}
      </h1>
      <ArticleList articles={data.contents} featured pinned={pinned} />
      <Pagination totalCount={data.totalCount} />
    </>
  );
}

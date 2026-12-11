import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import RelatedArticles from '../RelatedArticles';
import { getList, type Article } from '@/libs/microcms';

jest.mock('@/libs/microcms', () => ({
  getList: jest.fn(),
  LIST_FIELDS: 'id,title',
}));

const mockGetList = getList as jest.Mock;

const make = (id: string, extra: Partial<Article> = {}): Article => ({
  id,
  title: `Title ${id}`,
  description: `Desc ${id}`,
  content: '',
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-01T00:00:00.000Z',
  publishedAt: '2024-01-01T00:00:00.000Z',
  revisedAt: '2024-01-01T00:00:00.000Z',
  ...extra,
});

const list = (...ids: string[]) => ({
  contents: ids.map((id) => make(id)),
  totalCount: ids.length,
  offset: 0,
  limit: 10,
});

const tag = { id: 't1', name: 'T', createdAt: '', updatedAt: '' };

const titles = () =>
  screen.getAllByRole('link').map((l) => l.getAttribute('href')?.replace('/articles/', ''));

const renderIt = async (current: Article, limit?: number) =>
  render(await RelatedArticles({ current, limit }));

describe('RelatedArticles', () => {
  beforeEach(() => {
    mockGetList.mockReset();
  });

  it('指定した記事を指定順で先頭に出し、残りをタグで埋める', async () => {
    const current = make('cur', { tags: [tag], nextReads: [make('n2'), make('n1')] });
    mockGetList
      .mockResolvedValueOnce(list('n1', 'n2'))
      .mockResolvedValueOnce(list('x1', 'cur', 'n1', 'x2'));
    await renderIt(current);

    expect(mockGetList).toHaveBeenNthCalledWith(1, { ids: 'n2,n1', limit: 2, fields: 'id,title' });
    expect(mockGetList).toHaveBeenNthCalledWith(2, {
      limit: 4,
      filters: 'tags[contains]t1',
      fields: 'id,title',
    });
    expect(titles()).toEqual(['n2', 'n1', 'x1']);
  });

  it('指定の一部が取得結果に無い（下書き）ときは公開分とタグで埋める', async () => {
    const current = make('cur', { tags: [tag], nextReads: [make('n1'), make('draft')] });
    mockGetList.mockResolvedValueOnce(list('n1')).mockResolvedValueOnce(list('x1', 'x2', 'x3'));
    await renderIt(current);

    expect(titles()).toEqual(['n1', 'x1', 'x2']);
  });

  it('上限より多く指定し先頭が下書きのときは、後ろの指定で埋めてタグ検索をしない', async () => {
    const current = make('cur', {
      tags: [tag],
      nextReads: [make('draft'), make('n1'), make('n2'), make('n3')],
    });
    mockGetList.mockResolvedValueOnce(list('n1', 'n2', 'n3'));
    await renderIt(current);

    expect(mockGetList).toHaveBeenCalledTimes(1);
    expect(mockGetList).toHaveBeenCalledWith({
      ids: 'draft,n1,n2,n3',
      limit: 4,
      fields: 'id,title',
    });
    expect(titles()).toEqual(['n1', 'n2', 'n3']);
  });

  it('指定が無いときはタグ検索 1 回だけで、いまと同じ結果', async () => {
    const current = make('cur', { tags: [tag] });
    mockGetList.mockResolvedValueOnce(list('x1', 'cur', 'x2', 'x3', 'x4'));
    await renderIt(current);

    expect(mockGetList).toHaveBeenCalledTimes(1);
    expect(mockGetList).toHaveBeenCalledWith({
      limit: 4,
      filters: 'tags[contains]t1',
      fields: 'id,title',
    });
    expect(titles()).toEqual(['x1', 'x2', 'x3']);
  });

  it('指定分の取得が空（失敗）のときはタグの関連記事だけを出す', async () => {
    const current = make('cur', { tags: [tag], nextReads: [make('n1')] });
    mockGetList
      .mockResolvedValueOnce({ contents: [], totalCount: 0, offset: 0, limit: 0 })
      .mockResolvedValueOnce(list('x1', 'x2'));
    await renderIt(current);

    expect(titles()).toEqual(['x1', 'x2']);
  });

  it('自分自身・重複を指定しても出ない', async () => {
    const current = make('cur', {
      tags: [tag],
      nextReads: [make('cur'), make('n1'), make('n1')],
    });
    mockGetList
      .mockResolvedValueOnce(list('n1'))
      .mockResolvedValueOnce(list('n1', 'cur', 'x1', 'x2'));
    await renderIt(current);

    expect(mockGetList).toHaveBeenNthCalledWith(1, { ids: 'n1', limit: 1, fields: 'id,title' });
    expect(titles()).toEqual(['n1', 'x1', 'x2']);
  });

  it('タグも指定も無ければ何も出さない', async () => {
    const out = await RelatedArticles({ current: make('cur') });
    expect(out).toBeNull();
    expect(mockGetList).not.toHaveBeenCalled();
  });
});

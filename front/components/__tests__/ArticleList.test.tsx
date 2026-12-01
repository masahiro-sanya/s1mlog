import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import ArticleList from '../ArticleList';
import { Article } from '@/libs/microcms';

describe('ArticleList', () => {
  const mockArticles: Article[] = [
    {
      id: '1',
      title: 'First Article',
      description: 'This is the first article',
      content: 'Content 1',
      tags: [{ id: 'tag1', name: 'React', createdAt: '', updatedAt: '' }],
      thumbnail: {
        url: 'https://example.com/image1.jpg',
        width: 800,
        height: 600,
      },
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
      publishedAt: '2024-01-01T00:00:00.000Z',
      revisedAt: '2024-01-01T00:00:00.000Z',
    },
  ];

  it('記事タイトルを表示する', () => {
    render(<ArticleList articles={mockArticles} />);

    expect(screen.getByText('First Article')).toBeInTheDocument();
  });

  it('記事へのリンクを生成する', () => {
    render(<ArticleList articles={mockArticles} />);

    const links = screen.getAllByRole('link');
    const articleLink = links.find((link) => link.getAttribute('href') === '/articles/1');

    expect(articleLink).toBeDefined();
  });

  it('日付を表示する', () => {
    render(<ArticleList articles={mockArticles} />);

    // 日付がフォーマットされて表示される
    expect(screen.getByText('2024.01.01')).toBeInTheDocument();
  });

  it('タグは先頭の 1 個だけ表示する', () => {
    const withTags: Article[] = [
      {
        ...mockArticles[0],
        tags: [
          { id: 'tag1', name: 'React', createdAt: '', updatedAt: '' },
          { id: 'tag2', name: 'Next.js', createdAt: '', updatedAt: '' },
        ],
      },
    ];

    render(<ArticleList articles={withTags} />);

    expect(screen.getByText(/React/)).toBeInTheDocument();
    expect(screen.queryByText(/Next\.js/)).not.toBeInTheDocument();
  });

  it('空の記事リストを処理できる', () => {
    render(<ArticleList articles={[]} />);

    // 空のリストの場合は「記事がありません。」が表示される
    expect(screen.getByText('記事がありません。')).toBeInTheDocument();
  });

  it('複数の記事を表示できる', () => {
    const multipleArticles: Article[] = [
      ...mockArticles,
      {
        ...mockArticles[0],
        id: '2',
        title: 'Second Article',
        createdAt: '2024-01-02T00:00:00.000Z',
      },
    ];

    render(<ArticleList articles={multipleArticles} />);

    expect(screen.getByText('First Article')).toBeInTheDocument();
    expect(screen.getByText('Second Article')).toBeInTheDocument();
  });

  it('cover がある記事は、切り抜いた写真をカードに出す', () => {
    const withCover: Article[] = [
      {
        ...mockArticles[0],
        cover: { url: 'https://example.com/cover.jpg', width: 1600, height: 900 },
      },
    ];

    const { container } = render(<ArticleList articles={withCover} />);

    const img = container.querySelector('img');
    expect(img).toHaveAttribute(
      'src',
      'https://example.com/cover.jpg?fm=webp&fit=crop&w=800&h=600',
    );
  });

  it('cover が無い記事は、thumbnail があっても写真を出さない', () => {
    const { container } = render(<ArticleList articles={mockArticles} />);

    expect(container.querySelector('img')).toBeNull();
  });

  describe('featured', () => {
    const three: Article[] = [
      ...mockArticles,
      { ...mockArticles[0], id: '2', title: 'Second Article' },
      { ...mockArticles[0], id: '3', title: 'Third Article' },
    ];

    it('先頭の 1 本を見出しで大きく置き、残りをカードで並べる', () => {
      render(<ArticleList articles={three} featured />);

      expect(screen.getByRole('heading', { level: 2, name: 'First Article' })).toBeInTheDocument();
      expect(screen.getByText(/LATEST/)).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 2, name: '記事一覧' })).toBeInTheDocument();
      const cards = screen.getAllByRole('listitem');
      expect(cards).toHaveLength(2);
      expect(cards[0]).toHaveTextContent('Second Article');
      expect(cards[1]).toHaveTextContent('Third Article');
    });

    it('先頭の 1 本に cover があれば、大きい写真を出す', () => {
      const withCover: Article[] = [
        {
          ...three[0],
          cover: { url: 'https://example.com/cover.jpg', width: 1600, height: 900 },
        },
        ...three.slice(1),
      ];

      const { container } = render(<ArticleList articles={withCover} featured />);

      const images = container.querySelectorAll('img');
      expect(images).toHaveLength(1);
      expect(images[0]).toHaveAttribute(
        'src',
        'https://example.com/cover.jpg?fm=webp&fit=crop&w=1400&h=560',
      );
    });

    it('featured を渡さなければ、全部をカードで並べる', () => {
      render(<ArticleList articles={three} />);

      expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
      expect(screen.queryByText(/LATEST/)).not.toBeInTheDocument();
      expect(screen.getAllByRole('listitem')).toHaveLength(3);
    });

    it('pinned を渡すと、その記事を大きく置き、一覧からは外す', () => {
      render(<ArticleList articles={three} featured pinned={three[1]} />);

      expect(screen.getByRole('heading', { level: 2, name: 'Second Article' })).toBeInTheDocument();
      expect(screen.getByText(/PICK UP/)).toBeInTheDocument();
      expect(screen.queryByText(/LATEST/)).not.toBeInTheDocument();
      const cards = screen.getAllByRole('listitem');
      expect(cards).toHaveLength(2);
      expect(cards[0]).toHaveTextContent('First Article');
      expect(cards[1]).toHaveTextContent('Third Article');
    });

    it('pinned が一覧に無い記事でも大きく置き、一覧は全部をカードで並べる', () => {
      const old: Article = { ...mockArticles[0], id: '99', title: 'Old Pinned Article' };

      render(<ArticleList articles={three} featured pinned={old} />);

      expect(
        screen.getByRole('heading', { level: 2, name: 'Old Pinned Article' }),
      ).toBeInTheDocument();
      expect(screen.getAllByRole('listitem')).toHaveLength(3);
    });

    it('pinned が null なら、先頭の 1 本を LATEST で大きく置く', () => {
      render(<ArticleList articles={three} featured pinned={null} />);

      expect(screen.getByRole('heading', { level: 2, name: 'First Article' })).toBeInTheDocument();
      expect(screen.getByText(/LATEST/)).toBeInTheDocument();
      expect(screen.getAllByRole('listitem')).toHaveLength(2);
    });

    it('featured を渡さなければ、pinned があっても全部をカードで並べる', () => {
      render(<ArticleList articles={three} pinned={three[1]} />);

      expect(screen.queryByText(/PICK UP/)).not.toBeInTheDocument();
      expect(screen.getAllByRole('listitem')).toHaveLength(3);
    });

    it('記事が 1 本だけなら、大きい 1 本だけを出す', () => {
      render(<ArticleList articles={mockArticles} featured />);

      expect(screen.getByRole('heading', { level: 2, name: 'First Article' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 2, name: '記事一覧' })).not.toBeInTheDocument();
      expect(screen.queryByRole('list')).not.toBeInTheDocument();
    });
  });
});

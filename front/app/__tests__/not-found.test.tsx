import { render, screen } from '@testing-library/react';
import NotFound, { metadata } from '../not-found';

describe('NotFound（app/not-found.tsx）', () => {
  it('サイト名だけでない題名を持ち、検索に載せない', () => {
    expect(metadata.title).toBe('ページが見つかりませんでした');
    expect(metadata.robots).toEqual({ index: false, follow: true });
  });

  it('404 と案内文を表示する', () => {
    render(<NotFound />);
    expect(screen.getByText('404')).toBeInTheDocument();
    expect(screen.getByText('ページが見つかりませんでした')).toBeInTheDocument();
  });
});

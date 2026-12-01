import { render } from '@testing-library/react';
import EasyLink from '../EasyLink';

jest.mock('next/navigation', () => ({ usePathname: () => '/articles/abc' }));

const CODE = `<!-- START MoshimoAffiliateEasyLink -->
<script type="text/javascript">
window.__easyLinkRan = (window.__easyLinkRan || 0) + 1;
</script>
<div id="msmaflink-ABCde">リンク</div>
<!-- MoshimoAffiliateEasyLink END -->`;

describe('EasyLink', () => {
  beforeEach(() => {
    (window as unknown as { __easyLinkRan?: number }).__easyLinkRan = 0;
  });

  it('元のコードを入れ、script を作り直して実行する（二重実行はしない）', () => {
    document.body.innerHTML = '';
    const el = document.createElement('div');
    el.className = 'easy-link';
    el.setAttribute('data-easy-link', CODE);
    document.body.appendChild(el);

    const { rerender } = render(<EasyLink />);

    const script = el.querySelector('script');
    expect(script).not.toBeNull();
    expect(script?.textContent).toBe('\nwindow.__easyLinkRan = (window.__easyLinkRan || 0) + 1;\n');
    expect(script?.getAttribute('type')).toBe('text/javascript');
    expect(el.querySelector('#msmaflink-ABCde')).not.toBeNull();
    expect((window as unknown as { __easyLinkRan?: number }).__easyLinkRan).toBe(1);

    rerender(<EasyLink />);
    expect((window as unknown as { __easyLinkRan?: number }).__easyLinkRan).toBe(1);
  });

  it('bundle.js を読み終えてから DOMContentLoaded を送り直し、読み込み済みならすぐ送る', () => {
    document.body.innerHTML = '';
    const bundle = document.createElement('script');
    bundle.id = 'msmaflink';
    document.body.appendChild(bundle);
    const listener = jest.fn();
    window.addEventListener('DOMContentLoaded', listener);

    const first = document.createElement('div');
    first.className = 'easy-link';
    first.setAttribute('data-easy-link', CODE);
    document.body.appendChild(first);
    const { unmount } = render(<EasyLink />);
    expect(listener).not.toHaveBeenCalled();

    bundle.dispatchEvent(new Event('load'));
    expect(listener).toHaveBeenCalledTimes(1);
    unmount();

    const second = document.createElement('div');
    second.className = 'easy-link';
    second.setAttribute('data-easy-link', CODE);
    document.body.appendChild(second);
    render(<EasyLink />);
    expect(listener).toHaveBeenCalledTimes(2);

    window.removeEventListener('DOMContentLoaded', listener);
  });

  it('bundle.js の読み込みに失敗したら script 要素を外し、次の記事で取り直せるようにする', () => {
    document.body.innerHTML = '';
    const bundle = document.createElement('script');
    bundle.id = 'msmaflink';
    document.body.appendChild(bundle);
    const el = document.createElement('div');
    el.className = 'easy-link';
    el.setAttribute('data-easy-link', CODE);
    document.body.appendChild(el);
    render(<EasyLink />);

    bundle.dispatchEvent(new Event('error'));
    expect(document.getElementById('msmaflink')).toBeNull();
  });

  it('DOM から消えた script から積まれたキューを捨てる', () => {
    document.body.innerHTML = '';
    const gone = document.createElement('script');
    const alive = document.createElement('script');
    document.body.appendChild(alive);
    const args = (s: Element) => Object.assign([] as unknown as IArguments, { currentScript: s });
    window.msmaflink = { q: [args(gone), args(alive)] };

    const el = document.createElement('div');
    el.className = 'easy-link';
    el.setAttribute('data-easy-link', CODE);
    document.body.appendChild(el);
    render(<EasyLink />);

    expect(window.msmaflink.q).toHaveLength(1);
    expect((window.msmaflink.q![0] as IArguments & { currentScript: Element }).currentScript).toBe(
      alive,
    );
    delete window.msmaflink;
  });
});

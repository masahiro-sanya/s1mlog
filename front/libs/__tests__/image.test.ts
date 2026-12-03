import { cropUrl, fitSize, resizeUrl, shareImageUrl } from '../image';

const url = 'https://images.microcms-assets.io/assets/abc/def/hero.jpg';

describe('cropUrl', () => {
  it('指定の大きさで切り抜くクエリを付ける', () => {
    expect(cropUrl(url, 640, 360)).toBe(`${url}?fm=webp&fit=crop&w=640&h=360`);
  });
});

describe('resizeUrl', () => {
  it('幅だけを指定し、切り抜かないクエリを付ける', () => {
    expect(resizeUrl(url, 960)).toBe(`${url}?fm=webp&fit=max&w=960`);
  });
});

describe('fitSize', () => {
  it('16:9 の写真は幅いっぱいに収まる', () => {
    expect(fitSize(1920, 1080, 960, 540)).toEqual({ width: 960, height: 540 });
  });

  it('4:3 の写真は高さで収まり、幅が狭くなる', () => {
    expect(fitSize(1800, 1350, 960, 540)).toEqual({ width: 720, height: 540 });
  });

  it('縦長の写真も高さで収まる', () => {
    expect(fitSize(1000, 2000, 960, 540)).toEqual({ width: 270, height: 540 });
  });

  it('極端に横長の写真は幅で収まる', () => {
    expect(fitSize(3000, 1000, 960, 540)).toEqual({ width: 960, height: 320 });
  });

  it('元の大きさより大きくはしない', () => {
    expect(fitSize(400, 300, 960, 540)).toEqual({ width: 400, height: 300 });
  });

  it('元の大きさが分からないときは 16:9 で枠いっぱいとみなす', () => {
    expect(fitSize(undefined, undefined, 960, 540)).toEqual({ width: 960, height: 540 });
    expect(fitSize(0, 0, 960, 540)).toEqual({ width: 960, height: 540 });
  });
});

describe('shareImageUrl', () => {
  const cover = { url: 'https://images.microcms-assets.io/assets/abc/cover.jpg' };
  const thumbnail = { url: 'https://images.microcms-assets.io/assets/abc/thumb.jpg' };

  it('cover があるときは cover を返すこと', () => {
    expect(shareImageUrl({ cover, thumbnail })).toBe(cover.url);
  });

  it('cover が無いときは thumbnail を返すこと', () => {
    expect(shareImageUrl({ thumbnail })).toBe(thumbnail.url);
  });

  it('cover の URL が空のときは thumbnail を返すこと', () => {
    expect(shareImageUrl({ cover: { url: '' }, thumbnail })).toBe(thumbnail.url);
  });

  it('どちらも無いときは undefined を返すこと', () => {
    expect(shareImageUrl({})).toBeUndefined();
  });
});

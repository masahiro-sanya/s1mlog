/**
 * microCMS の画像 URL に、指定の大きさで切り抜いた WebP を返すクエリを付ける
 */
export const cropUrl = (url: string, width: number, height: number): string =>
  `${url}?fm=webp&fit=crop&w=${width}&h=${height}`;

/**
 * microCMS の画像 URL に、縦横比を変えずに指定の幅まで縮めた WebP を返すクエリを付ける（元より大きくはしない）
 */
export const resizeUrl = (url: string, width: number): string =>
  `${url}?fm=webp&fit=max&w=${width}`;

/**
 * 写真を、縦横比を変えずに枠（最大の幅と高さ）へ収めたときの表示の大きさを返す
 * 元の大きさより大きくはしない。元の大きさが分からないときは 16:9 で枠いっぱいとみなす
 */
export const fitSize = (
  width: number | undefined,
  height: number | undefined,
  maxWidth: number,
  maxHeight: number,
): { width: number; height: number } => {
  const known = Boolean(width && height && width > 0 && height > 0);
  const ratio = known ? (width as number) / (height as number) : 16 / 9;
  const fitted = Math.min(maxWidth, maxHeight * ratio, known ? (width as number) : maxWidth);
  return { width: Math.round(fitted), height: Math.round(fitted / ratio) };
};

/**
 * 記事を X などで共有したときの画像（og:image・構造化データの image）の URL を返す
 * 記事の上に出す写真（cover）を優先し、無ければ SNS 用のサムネイル。どちらも無ければ undefined
 */
export const shareImageUrl = (article: {
  cover?: { url: string };
  thumbnail?: { url: string };
}): string | undefined => article.cover?.url || article.thumbnail?.url || undefined;

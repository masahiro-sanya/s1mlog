import { cropUrl } from '@/libs/image';

type Props = {
  url: string;
  className: string;
};

// 一覧の先頭の 1 本に敷く写真。スマホは 4:3、それより広い幅は横長に切り抜く
export default function CoverPicture({ url, className }: Props) {
  return (
    <picture>
      <source
        media="(max-width: 640px)"
        srcSet={`${cropUrl(url, 640, 480)} 1x, ${cropUrl(url, 1280, 960)} 2x`}
      />
      <source srcSet={`${cropUrl(url, 1400, 560)} 1x, ${cropUrl(url, 2400, 960)} 2x`} />
      <img
        src={cropUrl(url, 1400, 560)}
        alt=""
        className={className}
        fetchPriority="high"
        width={1400}
        height={560}
      />
    </picture>
  );
}

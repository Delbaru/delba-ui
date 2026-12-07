import type { box as BoxContract } from '../../core/layout/box';

import { getImageProps, type ImageProps } from 'next/image';
import { resolveResponsive, } from '#core';
import { SCALE } from '#frontend-generated/scale';
import { imageUnoptimized, nativeImageSizes } from './optimization';
import { imageSourceSizes } from './source-sizing';
import type { Props, Source as ImgSource } from './Img.types';
import { IMG_DEFAULTS } from './Img.config';

export function imageAddress(source: ImgSource): string {
  if (typeof source === 'string') return source;
  return 'default' in source ? source.default.src : source.src;
}

export function prepareImage(props: Props, box: BoxContract.Props, native: Omit<ImageProps, 'src' | 'alt'>) {
  const { src, sizes, sizes_width, sizes_height, object_fit, quality, priority, loading, fetchPriority } = props;
  if (quality !== undefined && (quality < 1 || quality > 100)) {
    throw new Error(`[Img] quality must be between 1 and 100. Got: ${quality}`);
  }
  const [desktop, mobile, tablet] = Array.isArray(src) ? src : [src, null, null];
  const automatic = !sizes && sizes_width === undefined && sizes_height === undefined && !priority
    && native.preload !== true && loading !== 'eager'
    && object_fit !== undefined && resolveResponsive(object_fit).every(value => value === 'contain');
  const shared = {
    ...native,
    loading: priority ? 'eager' : (loading ?? (automatic ? 'lazy' : undefined)),
    fetchPriority: priority ? 'high' : fetchPriority,
    alt: typeof props.alt === 'string' ? props.alt : '',
    fill: true,
    quality: quality === undefined ? undefined : Math.max(1, Math.min(100, quality)),
  } satisfies Omit<ImageProps, 'src'>;

  function prepare(source: ImgSource, main = false) {
    const fallback = sizes || imageSourceSizes({
      width: sizes_width ?? props.root_w ?? box.w,
      height: sizes_height ?? props.root_h ?? box.h,
      ratio: props.ratio, object_fit: object_fit ?? IMG_DEFAULTS.object_fit, source, scale: SCALE,
    });
    return {
      ...shared, src: source,
      sizes: main && automatic && !sizes ? nativeImageSizes(fallback) : fallback,
      unoptimized: imageUnoptimized(imageAddress(source), native.unoptimized),
    };
  }

  const image = prepare(desktop, true);
  const sources = [
    { source: mobile, media: 'mobile' as const },
    { source: tablet, media: 'tablet' as const },
  ].flatMap(({ source, media }) => {
    if (source === null) return [];
    // A desktop-valued mobile source must still override a distinct tablet source below 768px.
    const mobileOverridesTablet = media === 'mobile' && tablet !== null && tablet !== desktop;
    if (source === desktop && !mobileOverridesTablet) return [];
    const prepared = prepare(source);
    const result = getImageProps(prepared).props;
    const srcSet = result.srcSet ?? result.src.replace(/[\t\n\f\r ]/g, encodeURIComponent);
    return [{ media, srcSet, sizes: prepared.sizes }];
  });
  return {
    address: imageAddress(desktop),
    identity: JSON.stringify([
      imageAddress(desktop),
      imageAddress(mobile ?? tablet ?? desktop),
      imageAddress(tablet ?? desktop),
    ]),
    image, sources,
    picture: sources.length ? getImageProps(image).props : null,
  };
}

export type ImageResource = ReturnType<typeof prepareImage>;

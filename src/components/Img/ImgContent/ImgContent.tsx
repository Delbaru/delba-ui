import Image from 'next/image';
import type { Props } from '../Img.types';
import type { ImageResource } from '../Img.resource';
import { classes as cx, query as MEDIA_QUERY } from '#core';
import styles from './ImgContent.module.scss';

interface ImgContentProps {
  resource: ImageResource;
  className: string;
  onLoad: Props['onLoad'];
  onError: Props['onError'];
}

export function ImgContent({ resource, className, onLoad, onError }: ImgContentProps) {
  const media = { mobile: MEDIA_QUERY.mobile, tablet: MEDIA_QUERY.below };
  const events = { onLoad, onError, draggable: false, 'data-img-image': '' };
  if (!resource.picture) {
    return <Image
        {...resource.image}
        {...events}
        className={cx(styles.ImgContent, className)}
    />;
  }
  return (
    <picture className={styles.ImgContent}>
      {resource.sources.map(source => (
        <source
            key={source.media}
            media={media[source.media]}
            srcSet={source.srcSet}
            sizes={source.sizes}
        />
      ))}
      <img
          {...resource.picture}
          {...events}
          alt={resource.image.alt}
          className={className}
      />
    </picture>
  );
}

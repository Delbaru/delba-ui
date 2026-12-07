'use client';


import { Flex } from '../../Flex';
import { Text } from '../../Text';
import { Icon } from '../../Icon/Icon';
import { MEDIA_UPLOAD_ICON } from '../MediaDropDown.config';
import type { MediaDropDownModel } from '../MediaDropDown.model';
import styles from './MediaDropzone.module.scss';
import { Button } from '../../Button';
import { Input } from '../../Input';

export function MediaDropzone({ media }: { media: Pick<MediaDropDownModel, 'file' | 'link' | 'drag' | 'labels' | 'disabled'> }) {
  return (
    <Flex
        className={styles.MediaDropzone}
        dir={['column', 'column', 'column']}
        gap={[12, 12, 12]}
        w={['100%', null, null]}
    >
      <Button
          type="button"
          w={['100%', null, null]}
          p={[24, 24, 24]}
          pl={[16, 16, 16]}
          pr={[16, 16, 16]}
          r={[12, 12, 12]}
          bg={['var(--white-100)', 'var(--white-100)', 'var(--white-100)']}
          border_width={1}
          border_style="dashed"
          border_color="var(--line)"
          className={styles.DropZone}
          state={media.drag.active ? 'dragging' : undefined}
          disabled={media.disabled}
          onClick={media.file.open}
          onDragEnter={media.drag.enter}
          onDragOver={media.drag.over}
          onDragLeave={media.drag.leave}
          onDrop={media.drag.drop}
      >
        <Flex
            dir={['column', 'column', 'column']}
            align={['center', 'center', 'center']}
            gap={[8, 8, 8]}
        >
          <Icon
              src={MEDIA_UPLOAD_ICON}
              w={[20, 20, 20]}
              h={[20, 20, 20]}
              className={styles.DropZoneIcon}
          />

          <Flex
              align={['center', 'center', 'center']}
              gap={[8, 8, 8]}
          >
            <Text
                font={['micro', 'micro', 'micro']}
                color="var(--black)"
            >{media.labels.title}</Text>
            <Text
                font={['micro', 'micro', 'micro']}
                color="var(--line)"
                aria-hidden
            >
              ·
            </Text>
            <Text
                font={['micro', 'micro', 'micro']}
                color="var(--text-muted)"
            >{media.labels.hint}</Text>
          </Flex>
        </Flex>
      </Button>

      <Flex
          align={['center', 'center', 'center']}
          gap={[8, 8, 8]}
      >
        <Input
            value={media.link.value}
            onChange={media.link.change}
            onKeyDown={media.link.keyDown}
            disabled={media.disabled}
            placeholder={media.link.placeholder}
            aria-label={media.link.placeholder}
            grow={[1, 1, 1]}
            min_w={[0, 0, 0]}
            h={[40, 40, 40]}
            r={[12, 12, 12]}
            p={[0, 0, 0]}
            pl={[12, 12, 12]}
            pr={[12, 12, 12]}
            bg={['var(--white-100)', 'var(--white-100)', 'var(--white-100)']}
            border_width={1}
            border_style="solid"
            border_color="var(--line)"
        />

        <Button
            type="button"
            bg="var(--primary)"
            color="var(--on-fill, var(--primary-foreground))"
            border_width={2}
            border_style="solid"
            border_color="var(--primary)"
            states={{
                hover: {
                    bg: 'var(--primary-hover)',
                    border_color: 'var(--primary-hover)',
                },
                pressed: {
                    bg: 'var(--primary-pressed)',
                    border_color: 'var(--primary-pressed)',
                },
                disabled: {
                    opacity: 0.2,
                },
            }}
            h={[40, 40, 40]}
            r={[12, 12, 12]}
            p={[0, 0, 0]}
            pl={[16, 16, 16]}
            pr={[16, 16, 16]}
            disabled={media.disabled || !media.link.value.trim()}
            onClick={media.link.submit}
        >
          <Text font={['micro', 'micro', 'micro']}>{media.link.submitLabel}</Text>
        </Button>
      </Flex>
    </Flex>
  );
}

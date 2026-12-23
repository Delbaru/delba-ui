'use client';

import { ElementFrame, type RootProps as InteractiveRootProps } from '#core/Element';
import { MotionLayers } from '#core/Motion';
import type { ReactNode, Ref } from 'react';
import { usePopupElement } from '../../core/Popup/Element';
import type { Tooltip } from '../../core/Popup/Popup';
import { useIconSwap } from './swap';
import { IconGlyph } from './IconGlyph/IconGlyph';
import { useIcon } from './Icon.model';
import type { Props } from './Icon.types';
import { classes as cx, type WithRef } from '#core';
import styles from './IconLink.module.scss';

function IconLink({ root, popup, children, originRef }: { root: InteractiveRootProps; popup?: Tooltip; children: ReactNode; originRef?: Ref<HTMLElement> }) {
    const link = usePopupElement({
        root: { ...root, className: cx(styles.IconLink, root.className) },
        popup,
        refs: [originRef],
    });
    const Host = link.host;

    return (
        <ElementFrame popup={link.popup}>
            <Host {...link.root}>{children}</Host>
        </ElementFrame>
    );
}

export function Icon(props: WithRef<Props, SVGSVGElement>) {
    const view = useIcon(props);
    const glyph = <IconGlyph {...view.glyph} />;
    const visual = view.stack ? (
        <span {...view.stack.root}>
            {glyph}
            <IconGlyph {...view.stack.glyph} />
        </span>
    ) : glyph;
    const frame = view.frame ? (
        <span {...view.frame}>
            <MotionLayers effects={view.effects} />
            {visual}
        </span>
    ) : visual;
    const swapped = useIconSwap(view.change, view.identity, view.ready, frame);

    if (!view.hasSource) return null;

    return (
        <ElementFrame
            collapse={view.collapse}
            popup={view.popup}
        >
            {view.link ? <IconLink {...view.link}>{swapped}</IconLink> : swapped}
        </ElementFrame>
    );
}

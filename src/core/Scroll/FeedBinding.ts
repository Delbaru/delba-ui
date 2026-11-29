'use client';

import { useMemo, useState } from 'react';
import { useFeedScroll, type FeedScrollOptions } from './Feed';

/** Structural collection port. No dependency on Backend, SDK transport, or a
 * specific application's cache. The collection still owns requests and target
 * cancellation; Scroll owns only the mounted viewport and its geometry.
 */
export type FeedResource = Pick<FeedScrollOptions, 'scope' | 'enabled' | 'edges' | 'target' | 'onTargetCancel'>;

export type FeedBindingOptions = {
    /** Keep a product's existing item attribute for receipts and accessibility. */
    itemAttribute?: FeedScrollOptions['itemAttribute'];
    liveEdge?: FeedScrollOptions['liveEdge'];
};

/** Connect a resource to one viewport using the existing Feed executor.
 * Callback refs rebind when a pending shell mounts/replaces its content,
 * including after an access/error state. Do not register another Feed for
 * these same nodes. Each invocation owns independent scroll intentions.
 *
 * @example
 * const feed = ui.scroll.feed.resource.use(activity);
 * <Flex ref={feed.viewportRef} ui={{ scroll: { preset: 'feed' } }}>
 *   <Flex ref={feed.contentRef}>{rows}</Flex>
 * </Flex>
 */
export function useFeedBinding(resource: FeedResource, options: FeedBindingOptions = {}) {
    const [viewportNode, viewportRef] = useState<HTMLDivElement | null>(null);
    const [contentNode, contentRef] = useState<HTMLDivElement | null>(null);
    // The low-level engine must see changed ref identity when a DOM node
    // actually changes. Ordinary resource renders preserve the same binding.
    const viewport = useMemo(() => ({ current: viewportNode }), [viewportNode]);
    const content = useMemo(() => ({ current: contentNode }), [contentNode]);
    const controls = useFeedScroll({
        ...resource,
        enabled: resource.enabled && viewportNode !== null && contentNode !== null,
        itemAttribute: options.itemAttribute ?? 'data-feed-id',
        liveEdge: options.liveEdge,
        viewport,
        content,
    });
    return { ...controls, viewport, content, viewportRef, contentRef };
}

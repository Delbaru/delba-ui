'use client';

import { Flex, frontend } from '@delba/frontend';
import { useCallback } from 'react';

function divHost(node: HTMLElement | null): HTMLDivElement | null {
    if (node === null) return null;
    const Div = node.ownerDocument.defaultView?.HTMLDivElement;
    if (Div && node instanceof Div) return node;
    throw new Error('Project activity fixture requires a div scroll host');
}

type Activity = { readonly id: string; readonly description: string };
type ActivityRead = Pick<frontend.scroll.feed.Options, 'edges' | 'target' | 'onTargetCancel'> & {
    readonly items: readonly Activity[];
};

/** Both project activity sort orders use the same two-edge resource contract. */
export function ProjectActivity({ project, activity, newestFirst = true }: {
    project: string;
    activity: ActivityRead;
    newestFirst?: boolean;
}) {
    const feed = frontend.scroll.feed.resource.use({
        ...activity,
        scope: project,
        enabled: true,
    }, { itemAttribute: 'data-activity-id', liveEdge: newestFirst ? 'start' : 'end' });
    const viewportRef = useCallback((node: HTMLElement | null) => {
        feed.viewportRef(divHost(node));
    }, [feed.viewportRef]);
    const contentRef = useCallback((node: HTMLElement | null) => {
        feed.contentRef(divHost(node));
    }, [feed.contentRef]);

    return (
        <Flex
            ref={viewportRef}
            h={240}
            dir="column"
            frontend={{ scroll: { preset: 'feed' } }}
            role="region"
            aria-label={`Project activity — ${project}`}
            tabIndex={0}
        >
            <Flex
                ref={contentRef}
                dir="column"
                shrink={0}
            >
                {activity.edges?.start.error !== undefined && (
                    <button onClick={() => void activity.edges?.start.retry()}>Retry newer activity</button>
                )}
                {activity.items.map(entry => (
                    <p
                        key={entry.id}
                        data-activity-id={entry.id}
                        aria-current={feed.targetId === entry.id || undefined}
                    >
                        {entry.description}
                    </p>
                ))}
                {activity.edges?.end.error !== undefined && (
                    <button onClick={() => void activity.edges?.end.retry()}>Retry older activity</button>
                )}
            </Flex>
        </Flex>
    );
}

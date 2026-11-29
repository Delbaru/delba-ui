'use client';

import { useRef } from 'react';
import { Flex, ui, type FeedScrollOptions } from '@delba/frontend';

type Activity = { readonly id: string; readonly description: string };
type ActivityRead = Pick<FeedScrollOptions, 'edges' | 'target' | 'onTargetCancel'> & {
    readonly items: readonly Activity[];
};

/** Both project activity sort orders use the same two-edge resource contract. */
export function ProjectActivity({ project, activity, newestFirst = true }: {
    project: string;
    activity: ActivityRead;
    newestFirst?: boolean;
}) {
    const viewport = useRef<HTMLDivElement>(null);
    const content = useRef<HTMLDivElement>(null);
    const feed = ui.scroll.feed.use({
        scope: project,
        enabled: true,
        viewport,
        content,
        itemAttribute: 'data-activity-id',
        liveEdge: newestFirst ? 'start' : 'end',
        edges: activity.edges,
        target: activity.target,
        onTargetCancel: activity.onTargetCancel,
    });

    return (
        <Flex
            ref={viewport}
            h={240}
            dir="column"
            ui={{ scroll: { preset: 'feed' } }}
            role="region"
            aria-label={`Project activity — ${project}`}
            tabIndex={0}
        >
            <Flex
                ref={content}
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

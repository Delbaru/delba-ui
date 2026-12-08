'use client';

import { Profiler, type ProfilerOnRenderCallback, type ReactNode } from 'react';
import { beginFrontendSpan, observedStart, sample, type FrontendDebugCapture } from './Observation';

export function reactRenderObserver(capture: FrontendDebugCapture, name: string): ProfilerOnRenderCallback {
    return (_id, phase, actualDuration, baseDuration, startTime, commitTime) => {
        const finish = beginFrontendSpan(capture, 'react.' + name + '.' + phase);
        if (!finish) return;
        // React reports render CPU duration and a commit timestamp, not commit
        // duration or the count of component function invocations.
        finish({ outcome: 'completed', startedAt: observedStart(startTime),
            durationMs: sample(commitTime - startTime), coverage: 'partial',
            metrics: { renderMs: sample(actualDuration), baseRenderMs: sample(baseDuration), commitCount: 1, renderCount: null } });
    };
}

/** Explicitly selected subtree, no global DevTools hook. React production builds
 * without profiling support may emit no measurements; that is not zero renders. */
export function PerformanceBoundary(props: Readonly<{ capture?: FrontendDebugCapture; name: string; children?: ReactNode }>) {
    if (!props.capture) return props.children;
    return (
        <Profiler
            id={props.name}
            onRender={reactRenderObserver(props.capture, props.name)}
        >
            {props.children}
        </Profiler>
    );
}

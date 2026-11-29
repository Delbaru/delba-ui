import { createPortal } from 'react-dom';
import { ui as author } from '../../../src/navigation';
import { navigation } from '../../../src/core/Navigation/Workspace';
import type { NavigationController } from '../../../src/core/Navigation/Scope';

export interface BroadcastNavigation {
    broadcastId: string | null;
    tab: 'live' | 'history';
    settingsOpen: boolean;
}

declare module '../../../src/core/Navigation/Definition' {
    interface NavigationRegistry {
        'navigation.fixture.broadcasts': BroadcastNavigation;
    }
}

export const broadcastNavigation = author.navigation.define<BroadcastNavigation>({
    id: 'navigation.fixture.broadcasts',
    initial: { broadcastId: null, tab: 'live', settingsOpen: false },
    url: ['broadcastId', 'tab'],
    fields: { tab: author.navigation.field.enum(['live', 'history']) },
});

function BroadcastSelection({ label, onRead }: {
    label: string;
    onRead?: (label: string, value: NavigationController<BroadcastNavigation>) => void;
}) {
    const state = navigation('navigation.fixture.broadcasts').use();
    onRead?.(label, state);
    return (
        <section data-broadcast-scope={label}>
            <output>{`${state.broadcastId ?? 'empty'}:${state.tab}:${state.settingsOpen}`}</output>
            <button onClick={() => void state.set({ broadcastId: label })}>Выбрать трансляцию</button>
            <button onClick={() => void state.set({ tab: 'history' })}>История</button>
            <button onClick={() => void state.set({ settingsOpen: !state.settingsOpen })}>Настройки</button>
        </section>
    );
}

/** Independent real React consumer for final browser QA: two scopes and a portal to the nearest scope. */
export function BroadcastsFixture({ portal, guard, onRead }: {
    portal?: Element;
    guard?: () => boolean | Promise<boolean>;
    onRead?: (label: string, value: NavigationController<BroadcastNavigation>) => void;
}) {
    return (
        <>
            <navigation.Scope
                definition={broadcastNavigation}
                scope="left"
                session="fixture-actor"
                initial={{ broadcastId: 'left' }}
                guard={guard}
            >
                <BroadcastSelection label="left" onRead={onRead} />
                {portal && createPortal(<BroadcastSelection label="portal-left" onRead={onRead} />, portal)}
            </navigation.Scope>
            <navigation.Scope
                definition={broadcastNavigation}
                scope="right"
                session="fixture-actor"
                initial={{ broadcastId: 'right', tab: 'history' }}
            >
                <BroadcastSelection label="right" onRead={onRead} />
            </navigation.Scope>
        </>
    );
}

export function MissingBroadcastScope() {
    return <BroadcastSelection label="missing" />;
}

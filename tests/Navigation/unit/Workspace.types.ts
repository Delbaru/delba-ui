import { navigation } from '../../../src/core/Navigation/Workspace';
import type { BroadcastNavigation } from '../integration/Broadcasts.fixture';

function TypedWorkspaceConsumer() {
    const state = navigation('navigation.fixture.broadcasts').use();
    const selection: BroadcastNavigation = state;
    const active = navigation('navigation.fixture.broadcasts').useSelection(value => value.broadcastId === 'id');
    const scalar: boolean = active.value;
    void scalar;
    void active.set({ broadcastId: null });
    // @ts-expect-error Selection snapshots must be scalar, not freshly allocated objects.
    navigation('navigation.fixture.broadcasts').useSelection(value => ({ id: value.broadcastId }));
    void state.set({ tab: 'history', broadcastId: null, settingsOpen: true });
    // @ts-expect-error Unknown registry names are not a global string-keyed store.
    navigation('unknown.workspace');
    // @ts-expect-error Unknown field.
    void state.set({ secret: 'value' });
    // @ts-expect-error Enum is retained through the registered resource.
    void state.set({ tab: 'invalid' });
    // @ts-expect-error Nullable room ids do not permit arbitrary objects.
    void state.set({ broadcastId: {} });
    return selection;
}

void TypedWorkspaceConsumer;

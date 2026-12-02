import { usePopup } from './core/Popup/Popup';
import { useAsync } from './core/Async/Async';
import { useActionInvocation } from './hooks/useActionInvocation';
import { useForm, useFormField } from './core/Form';
import { useDraft } from './core/Form/useDraft';
import { useFeedScroll, useFeedBinding } from './core/Scroll';
import { useCollapse } from './core/Collapse/Collapse';
import {
    defineCollection,
    useCollection,
    useCollectionItem,
    useCollectionCheck,
} from './core/Collection';
import { defineDisclosure, useDisclosure, useDisclosureItem } from '#core/Disclosure';
import { useElement } from '#core/Element';
import { navigation } from '#core/Navigation';
import { layout } from '#core/WorkspaceLayout';
import type {} from '#frontend-generated/Navigation/Registry.generated';
import { calendar, useCalendar } from '#core/Calendar';
import { useScopedSmoothScroll } from '#core/Scroll/Smooth';
import { useEdit, useEditActivity } from '#core/Edit';
import { useDuration } from '#core/Duration';
import { SurfaceScope, useSurface } from './core/Surface';

/** Shared UI mechanisms; product owners supply their own commands and scopes. */
export const ui = {
    surface: { Scope: SurfaceScope, use: useSurface },
    popup: { use: usePopup },
    async: { use: useAsync },
    form: { use: useForm, field: { use: useFormField }, draft: { use: useDraft } },
    action: { use: useActionInvocation },
    collection: {
        define: defineCollection,
        use: useCollection,
        item: { use: useCollectionItem },
        check: { use: useCollectionCheck },
    },
    calendar: { ...calendar, use: useCalendar },
    edit: { use: useEdit, activity: { use: useEditActivity } },
    duration: { use: useDuration },
    scroll: {
        feed: { use: useFeedScroll, resource: { use: useFeedBinding } },
        smooth: { use: useScopedSmoothScroll },
    },
    collapse: { use: useCollapse },
    disclosure: { define: defineDisclosure, use: useDisclosure, item: { use: useDisclosureItem } },
    navigation,
    layout,
    element: { use: useElement },
};

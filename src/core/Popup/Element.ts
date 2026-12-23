'use client';

import { useInteractiveElement, type InteractiveOptions, type PopupBinding } from '../Element';
import { resolvePopupOptions, usePopup, type Options } from './Popup';

export function usePopupBinding(options?: Options): PopupBinding | undefined {
    const input = resolvePopupOptions(options);
    const state = usePopup(input);
    return input ? { input, state } : undefined;
}

/** Attach a popup to an interactive host through the shared ref and event pipeline. */
export function usePopupElement({ popup, ...options }: Omit<InteractiveOptions, 'popup'> & { popup?: Options }) {
    const binding = usePopupBinding(options.disabled ? undefined : popup);
    return useInteractiveElement({ ...options, popup: binding });
}

import * as Popup from '../core/Popup/Popup';
import * as Async from '../core/Async/Async';
import * as AsyncState from '../core/Async/State';
import * as AsyncPhase from '../core/Async/Phase';
import { useAsyncPresence } from '../core/Async/Presence';
import { toast as showToast } from '../components/Toast/Toast.channel';
import { useToast } from '../components/Toast/ToastProvider';
import * as Toast from '../components/Toast/Toast.types';
import * as ToastProviderContract from '../components/Toast/ToastProvider/ToastProvider.types';
import { useTooltip } from '../hooks/useTooltip';
import * as TooltipContract from '../hooks/useTooltip';
import * as PopupContext from '../core/Popup/Context';

export namespace popup {
    export const use = Popup.usePopup;
    export namespace tooltip {
        export const use = useTooltip;
        export const Scope = Popup.TooltipScope;
        export const useScope = Popup.useTooltipScope;
    }
}

export namespace async {
    export const use = Async.useAsync;
    export const render = Async.renderAsyncContent;

    export const sourceState = AsyncState.asyncSourceState;
    export const resourcesState = AsyncState.asyncResourcesState;
    export const isEmpty = AsyncState.isAsyncEmpty;
    export const presence = { use: useAsyncPresence };
    export const phase = { sync: AsyncPhase.syncAsyncPhase, complete: AsyncPhase.completeAsyncPhase };
}

export namespace toast {
    export const show = showToast;
    export const use = useToast;
}

export declare namespace popup.tooltip {
    export import Options = TooltipContract.Options;
    export import Result = TooltipContract.Result;
    export import Props = TooltipContract.Props;
}

export declare namespace popup {
    export import Options = Popup.Options;
    export import Placement = Popup.Placement;
    export import Tooltip = Popup.Tooltip;
    export import MenuPosition = Popup.MenuPosition;
    export import Point = PopupContext.Point;
}

export declare namespace async {
    export import Options = Async.Options;
    export import Snapshot = Async.Snapshot;
    export import ContentOptions = Async.ContentOptions;
    export import Source = AsyncState.Source;
    export import Resources = AsyncState.Resources;
    export import Values = AsyncState.Values;
    export import Selection = AsyncState.Selection;
    export import Phase = AsyncPhase.Phase;
}

export declare namespace toast {
    export import Options = Toast.Options;
    export import Tone = Toast.Tone;
    export import Action = Toast.Action;
    export import Api = Toast.Api;
}

export declare namespace toast.provider {
    export import Props = ToastProviderContract.Props;
}

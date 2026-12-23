import { useForm, useFormField } from '../core/Form';
import { useDraft } from '../core/Form/useDraft';
import { createDraft, receiveDraft } from '../core/Form/Draft';
import { reconcileDraftValue, sameDraftValue, snapshotDraftValue } from '../core/Form/DraftValue';
import * as Invocation from '../hooks/ActionInvocationProvider';
import { useActionInvocation } from '../hooks/useActionInvocation';
import { NavigationGuardScope, useNavigationGuard, useNavigationAttempt } from '../core/Navigation/Guard';
import * as Form from '../core/Form/Form.types';
import * as Draft from '../core/Form/useDraft';
import * as DraftState from '../core/Form/Draft';
import * as Action from '../hooks/action-invocation.model';
import * as Guard from '../core/Navigation/Guard';

/** State mechanisms shared by the styled root and the CSS/editor-free client boundary. */
export namespace form {
    export const use = useForm;
    export namespace field { export const use = useFormField; }
    export namespace draft {
        export const use = useDraft;
        export const create = createDraft;
        export const receive = receiveDraft;
        export const reconcile = reconcileDraftValue;
        export const equal = sameDraftValue;
        export const snapshot = snapshotDraftValue;
        
        
        
        
    }
    
    
    
    
}

export namespace action {
    export const use = useActionInvocation;
    export const Provider = Invocation.ActionInvocationProvider;
    
    
    
    
    
    
}

export namespace navigation {
    export const guard = {
        Scope: NavigationGuardScope,
        use: useNavigationGuard,
        attempt: { use: useNavigationAttempt },
    };
    
}

export declare namespace form.draft {
    export import Options = Draft.Options;
    export import Storage = Form.Storage;
    export import Conflicts = DraftState.Conflicts;
    export import Snapshot = DraftState.Snapshot;
}

export declare namespace form {
    export import Options = Form.Options;
    export import Controller = Form.Controller;
    export import Scope = Form.Scope;
    export import Errors = Form.Errors;
}

export declare namespace action {
    export import Options = Action.Options;
    export import Controller = Action.Controller;
    export import Result = Invocation.Result;
    export import Binding = Action.Binding;
    export import FailureContext = Invocation.FailureContext;
    export import FailureHandler = Invocation.FailureHandler;
}

export declare namespace navigation {
    export import Attempt = Guard.Attempt;
}

export { beginFrontendSpan } from '../core/Performance/Observation';
export type { FrontendMeasurement, FrontendDebugCapture } from '../core/Performance/Observation';
export { observeNetwork, uniqueResourceTiming, observeDocumentNavigation, beginScreenOpening, observeBrowserWindow } from '../core/Performance/Browser';
export { reactRenderObserver, PerformanceBoundary } from '../core/Performance/React';
export { createFrontendDebugBridge } from '../core/Performance/Bridge';
export type { FrontendObservation, FrontendObservationBatch } from '../core/Performance/Bridge';

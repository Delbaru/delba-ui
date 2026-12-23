import * as FeedEdgeContract from '../core/Scroll/Edges';
import * as ScrollContract from '../core/Scroll/Surface';
import * as SmoothMathContract from '../core/Scroll/Smooth/smooth-scroll';
import * as SmoothContract from '../core/Scroll/Smooth/types';
import * as Scroll from '../core/Scroll';
import * as Feed from '../core/Scroll/Feed';
import * as FeedResource from '../core/Scroll/FeedBinding';
import { useScroll } from '../hooks/useScroll';
import { useScrollProgress } from '../hooks/useScrollProgress';
import { scrollTo, registerScrollProvider, unregisterScrollProvider } from '../core/base/scroll';

export namespace scroll {
    export const use = useScroll;
    export const progress = { use: useScrollProgress };
    export const to = scrollTo;
    export const register = registerScrollProvider;
    export const unregister = unregisterScrollProvider;
    export namespace feed {
        export const use = Scroll.useFeedScroll;
        export const resource = { use: Scroll.useFeedBinding };
    }
    export namespace smooth {
        export const use = Scroll.useScopedSmoothScroll;
        export const ignore = Scroll.SMOOTH_SCROLL_IGNORE;
    }
}

export declare namespace scroll.feed {
    export import Boundary = FeedEdgeContract.Boundary;
    export import Edge = FeedEdgeContract.Edge;
    export import Edges = FeedEdgeContract.Edges;
    export import Options = Feed.Options;
    export import Target = Feed.Target;
    export import Resource = FeedResource.Resource;
    export import BindingOptions = FeedResource.Options;
}

export declare namespace scroll.smooth {
    export import Options = SmoothContract.Options;
    export import Controller = SmoothContract.Controller;
    export import Target = SmoothContract.Target;
    export import ToOptions = SmoothContract.ToOptions;
    export import Easing = SmoothMathContract.Easing;
    export import Offset = SmoothMathContract.Offset;
}

export declare namespace scroll {
    export import Options = ScrollContract.Options;
}

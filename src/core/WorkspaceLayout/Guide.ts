/** Geometry for an anchored guide. The host chooses the target and visual tokens. */
export type Box = { top: number; left: number; width: number; height: number; radius: string };

type Viewport = { width: number; height: number };
type Rect = Pick<DOMRectReadOnly, 'top' | 'left' | 'right' | 'bottom'>;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(min, max), Math.max(min, value));

export function spotlight(
    rect: Rect,
    viewport: Viewport,
    corners: readonly string[],
    padding: number,
    inset = 4,
): Box {
    const horizontalInset = Math.min(inset, viewport.width / 2);
    const verticalInset = Math.min(inset, viewport.height / 2);
    const left = clamp(rect.left - padding, horizontalInset, viewport.width - horizontalInset);
    const top = clamp(rect.top - padding, verticalInset, viewport.height - verticalInset);
    const right = clamp(rect.right + padding, left, viewport.width - horizontalInset);
    const bottom = clamp(rect.bottom + padding, top, viewport.height - verticalInset);
    return {
        left,
        top,
        width: right - left,
        height: bottom - top,
        radius: corners.map(value => {
            if (value.includes('%')) return value;
            const parsed = parseFloat(value);
            const base = Number.isNaN(parsed) ? (padding ? 2 : 6) : parsed;
            return `${base + padding}px`;
        }).join(' '),
    };
}

export function cardPosition(
    box: Box | null,
    height: number,
    viewport: Viewport,
    { width: preferredWidth = 340, inset = 16, gap = 12, clearance = 20 } = {},
): { left: number; top: number } {
    const horizontalInset = Math.min(inset, viewport.width / 2);
    const verticalInset = Math.min(inset, viewport.height / 2);
    const width = Math.max(0, Math.min(preferredWidth, viewport.width - horizontalInset * 2));
    const maxLeft = viewport.width - width - horizontalInset;
    const maxTop = viewport.height - height - verticalInset;
    if (!box) {
        return {
            left: clamp((viewport.width - width) / 2, horizontalInset, maxLeft),
            top: clamp((viewport.height - height) / 2, verticalInset, maxTop),
        };
    }

    const right = box.left + box.width;
    const bottom = box.top + box.height;
    const left = right + width + clearance < viewport.width
        ? right + gap
        : box.left - width - gap >= horizontalInset
            ? box.left - width - gap
            : box.left;
    const below = bottom + height + clearance < viewport.height;
    return {
        left: clamp(left, horizontalInset, maxLeft),
        top: clamp(below ? bottom + gap : box.top - height - gap, verticalInset, maxTop),
    };
}

/** A visual target is a rendering observation, never a navigation decision. */
export function waitForSurface(
    test: () => boolean,
    signal: AbortSignal,
    options: { timeoutMs: number; attributeFilter: string[] },
): Promise<boolean> {
    if (!Number.isFinite(options.timeoutMs) || options.timeoutMs < 0) {
        return Promise.reject(new Error('Invalid visual observation timeout'));
    }
    return new Promise((resolve, reject) => {
        if (signal.aborted) {
            resolve(false);
            return;
        }
        let observer: MutationObserver | undefined;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let frame: number | undefined;
        let finished = false;

        const finish = (ready: boolean, failure?: { error: unknown }) => {
            if (finished) return;
            finished = true;
            observer?.disconnect();
            clearTimeout(timer);
            if (frame !== undefined) cancelAnimationFrame(frame);
            signal.removeEventListener('abort', abort);
            if (failure) reject(failure.error);
            else resolve(ready);
        };
        const abort = () => finish(false);
        const check = () => {
            if (finished) return;
            try {
                if (signal.aborted) finish(false);
                else if (test()) finish(true);
            } catch (error) {
                finish(false, { error });
            }
        };

        // Start the bound before the frame: a hidden tab may not render a frame.
        // The host's navigation owner is responsible for confirmation.
        signal.addEventListener('abort', abort, { once: true });
        try {
            timer = setTimeout(() => finish(false), options.timeoutMs);
            frame = requestAnimationFrame(() => {
                if (finished) return;
                try {
                    observer = new MutationObserver(check);
                    observer.observe(document.body, {
                        subtree: true,
                        childList: true,
                        attributes: true,
                        attributeFilter: options.attributeFilter,
                    });
                    check();
                } catch (error) {
                    finish(false, { error });
                }
            });
        } catch (error) {
            finish(false, { error });
        }
    });
}

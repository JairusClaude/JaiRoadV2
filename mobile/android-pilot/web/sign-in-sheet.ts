export function bindSignInSheet(busy: () => boolean) {
    const page = document.querySelector<HTMLElement>('#auth-page')!;
    const panel = document.querySelector<HTMLElement>('#sign-in-panel')!;
    const grip = document.querySelector<HTMLElement>('#sheet-grip')!;
    const backdrop = document.querySelector<HTMLElement>('#auth-backdrop')!;
    const preview = document.querySelector<HTMLElement>('#preview-screen')!;
    const start = document.querySelector<HTMLButtonElement>('#continue')!;
    const heading = document.querySelector<HTMLElement>('#sign-in-title')!;
    const closeButton =
        document.querySelector<HTMLButtonElement>('#close-sign-in')!;
    const content = document.querySelector<HTMLElement>('#sheet-content')!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let motion: Animation | undefined;
    let shade: Animation | undefined;
    let closing = false;
    let drag:
        { id: number; y: number; offset: number; time: number } | undefined;
    const offscreen = 'translateY(100dvh)';

    function stopMotion() {
        motion?.cancel();
        shade?.cancel();
        motion = undefined;
        shade = undefined;
    }

    function slide(to: string, opacity: number, done?: () => void) {
        const from = getComputedStyle(panel).transform;
        const fromOpacity = getComputedStyle(backdrop).opacity;
        stopMotion();
        panel.style.transform = to;
        backdrop.style.opacity = String(opacity);

        if (reduced.matches) {
            done?.();

            return;
        }

        const timing = { duration: 280, easing: 'cubic-bezier(.22,.75,.28,1)' };
        const current = panel.animate(
            [{ transform: from }, { transform: to }],
            timing,
        );
        motion = current;
        shade = backdrop.animate(
            [{ opacity: fromOpacity }, { opacity }],
            timing,
        );
        current.onfinish = () => {
            if (motion === current) {
                stopMotion();
                done?.();
            }
        };
    }

    function close() {
        stopMotion();
        drag = undefined;
        closing = false;
        page.hidden = true;
        preview.inert = false;
        panel.style.transform = '';
        backdrop.style.opacity = '';
        start.focus({ preventScroll: true });
    }

    function open() {
        if (!page.hidden) {
            return;
        }

        preview.inert = true;
        panel.style.transform = offscreen;
        backdrop.style.opacity = '0';
        page.hidden = false;
        content.scrollTop = 0;
        heading.focus({ preventScroll: true });
        slide('translateY(0)', 1);
    }

    function dismiss() {
        if (busy() || closing || page.hidden) {
            return;
        }

        closing = true;
        drag = undefined;

        if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
        }

        slide(offscreen, 0, close);
    }

    start.addEventListener('click', open);
    closeButton.addEventListener('click', dismiss);
    window.addEventListener('jairoads-back', (event) => {
        if (!page.hidden) {
            event.preventDefault();
            dismiss();
        }
    });
    panel.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            event.preventDefault();
            dismiss();
        }

        if (event.key !== 'Tab') {
            return;
        }

        const controls = [
            ...panel.querySelectorAll<HTMLElement>(
                'button:not(:disabled), input:not(:disabled)',
            ),
        ];
        const first = controls[0];
        const last = controls.at(-1);

        if (
            event.shiftKey &&
            [first, heading].includes(document.activeElement as HTMLElement)
        ) {
            event.preventDefault();
            last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    });

    grip.addEventListener('pointerdown', (event) => {
        if (
            !event.isPrimary ||
            event.button !== 0 ||
            busy() ||
            motion ||
            closing
        ) {
            return;
        }

        drag = {
            id: event.pointerId,
            y: event.clientY,
            offset: 0,
            time: performance.now(),
        };
        grip.setPointerCapture(event.pointerId);
    });
    grip.addEventListener('pointermove', (event) => {
        if (drag?.id !== event.pointerId) {
            return;
        }

        drag.offset = Math.max(0, event.clientY - drag.y);

        if (!reduced.matches) {
            panel.style.transform = `translateY(${drag.offset}px)`;
            backdrop.style.opacity = String(
                Math.max(0, 1 - drag.offset / panel.clientHeight),
            );
        }
    });
    function finishDrag(event: PointerEvent) {
        if (drag?.id !== event.pointerId) {
            return;
        }

        const { offset, time } = drag;
        drag = undefined;
        const quick =
            offset > 38 &&
            offset / Math.max(1, performance.now() - time) > 0.65;

        if (
            event.type === 'pointerup' &&
            !busy() &&
            (offset > Math.min(104, panel.clientHeight * 0.25) || quick)
        ) {
            dismiss();
        } else if (offset) {
            slide('translateY(0)', 1);
        }
    }
    grip.addEventListener('pointerup', finishDrag);
    grip.addEventListener('pointercancel', finishDrag);
    grip.addEventListener('lostpointercapture', finishDrag);

    return { close };
}

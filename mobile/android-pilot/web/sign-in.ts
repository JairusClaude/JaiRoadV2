import { hostMode } from './host-mode';
import { loadWorkspace, RequestError, Vault } from './queue';
import { bindSignInSheet } from './sign-in-sheet';
import './sign-in.css';

const element = <T extends HTMLElement>(id: string) =>
    document.getElementById(id) as T;
const form = element<HTMLFormElement>('credentials');
const submit = element<HTMLButtonElement>('submit');
const email = element<HTMLInputElement>('email');
const password = element<HTMLInputElement>('password');
const showPassword = element<HTMLButtonElement>('show-password');
const status = element('sign-in-status');

let signingIn = false;
const sheet = bindSignInSheet(() => signingIn);

if (location.hash) {
    history.replaceState(null, '', location.pathname);
}

function showStatus(message: string, error = false) {
    status.textContent = message;
    status.hidden = !message;
    status.dataset.error = String(error);
}

function renderConnection() {
    submit.disabled = signingIn;
    form.setAttribute('aria-busy', String(signingIn));

    if (!signingIn && status.dataset.error !== 'true') {
        showStatus(
            navigator.onLine
                ? ''
                : 'Offline Mode. Use the account you last signed in with on this phone. On a new phone, sign in online once to download your assigned work.',
        );
    }
}

function csrfCookie() {
    const name = 'XSRF-TOKEN=';
    const cookie = document.cookie
        .split('; ')
        .find((part) => part.startsWith(name));

    return cookie ? decodeURIComponent(cookie.slice(name.length)) : '';
}

class PilotUnreachable extends Error {}

async function startSession() {
    try {
        const response = await fetch('/login', {
            cache: 'no-store',
            credentials: 'same-origin',
            redirect: 'manual',
            signal: AbortSignal.timeout(12000),
        });

        if (response.status >= 500) {
            throw new PilotUnreachable();
        }

        return response;
    } catch {
        throw new PilotUnreachable();
    }
}

function sessionHeaders() {
    const csrf = csrfCookie();

    if (!csrf) {
        throw new Error('Could not start a secure session. Try again.');
    }

    return { Accept: 'application/json', 'X-XSRF-TOKEN': csrf };
}

async function authenticate(
    emailAddress: string,
    secret: string,
    remember: boolean,
) {
    // Open a Fortify guest session before validating the submitted credentials.
    // A previous online session is never proof of the newly submitted password.
    let session = await startSession();

    if (session.type === 'opaqueredirect') {
        const logout = await fetch('/logout', {
            method: 'POST',
            credentials: 'same-origin',
            redirect: 'error',
            signal: AbortSignal.timeout(12000),
            headers: sessionHeaders(),
        });

        if (!logout.ok) {
            throw new Error('Could not switch accounts. Try again.');
        }

        session = await startSession();
    }

    if (!session.ok || new URL(session.url).origin !== location.origin) {
        throw new Error('JaiROADS sign-in is temporarily unavailable.');
    }

    const response = await fetch('/login', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
        headers: { ...sessionHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
            email: emailAddress,
            password: secret,
            remember,
        }),
    });

    if (response.status === 422) {
        throw new Error('Check your email address and password and try again.');
    }

    if (response.status === 429) {
        throw new Error(
            'Too many attempts. Wait a minute before trying again.',
        );
    }

    if (response.status === 419) {
        throw new Error('Your sign-in session expired. Try again.');
    }

    if (!response.ok || (await response.json()).two_factor !== false) {
        throw new Error('JaiROADS could not sign you in. Try again.');
    }
}

async function openWorkspace(vault: Vault, offline: boolean) {
    const { openFieldReports } = await import('./main');
    password.value = '';
    sheet.close();
    await openFieldReports(vault, offline);
}

function openHostedDashboard() {
    password.value = '';

    if (!hostMode('show-online')) {
        location.replace('/dashboard');
    }
}

async function signInOffline(emailAddress: string, secret: string) {
    try {
        await openWorkspace(await Vault.open(emailAddress, secret), true);
    } catch {
        throw new Error(
            'Offline sign-in could not unlock this account. Use the email and password from your last online sign-in on this phone.',
        );
    }
}

form.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (signingIn) {
        return;
    }

    signingIn = true;
    showStatus('Signing in…');
    renderConnection();
    const emailAddress = email.value.trim().toLowerCase();
    const secret = password.value;

    try {
        if (!navigator.onLine) {
            await signInOffline(emailAddress, secret);

            return;
        }

        try {
            await authenticate(
                emailAddress,
                secret,
                new FormData(form).has('remember'),
            );
        } catch (error) {
            if (error instanceof PilotUnreachable) {
                try {
                    await signInOffline(emailAddress, secret);
                } catch {
                    throw new Error(
                        'JaiROADS is unavailable. Use the last credentials saved on this phone, or try again online.',
                    );
                }

                return;
            }

            throw error;
        }

        // Authentication already succeeded. An unavailable field-cache endpoint,
        // ineligible role, or local vault problem must not replace the dashboard.
        try {
            const workspace = await loadWorkspace();
            const vault = await Vault.prepare(emailAddress, secret, workspace);
            await openWorkspace(vault, false);
        } catch (error) {
            if (!(error instanceof RequestError && error.status === 403)) {
                showStatus(
                    'Offline preparation was unavailable. Saved fieldwork remains on this phone.',
                    true,
                );
            }

            openHostedDashboard();
        }
    } catch (error) {
        showStatus(
            error instanceof Error &&
                !['TypeError', 'TimeoutError', 'SyntaxError'].includes(
                    error.name,
                )
                ? error.message
                : 'Could not reach JaiROADS. Check your connection and try again.',
            true,
        );
    } finally {
        signingIn = false;
        renderConnection();
    }
});

showPassword.addEventListener('click', () => {
    const reveal = password.type === 'password';
    password.type = reveal ? 'text' : 'password';
    showPassword.setAttribute(
        'aria-label',
        reveal ? 'Hide password' : 'Show password',
    );
    document
        .getElementById('password-slash')
        ?.setAttribute('visibility', reveal ? 'visible' : 'hidden');
});

const roadIllustration = new URL(
    '../../../public/images/jairoads/road-mapping-fallback.svg',
    import.meta.url,
).href;
const worksIllustration = new URL(
    '../../../public/images/jairoads/infrastructure-fallback.svg',
    import.meta.url,
).href;
const slides = [
    {
        source: new URL('./road-mapping.jpg', import.meta.url).href,
        fallback: roadIllustration,
        focus: '71% 50%',
        alt: 'Aerial view of a roadway and excavation beside a river.',
        title: 'See where the work happens.',
        description:
            'Find road coverage and the projects tied to each location.',
    },
    {
        source: new URL(
            '../../../public/images/jairoads/road-rehabilitation.jpg',
            import.meta.url,
        ).href,
        fallback: worksIllustration,
        focus: '65% 49%',
        alt: 'Road workers laying asphalt with paving equipment.',
        title: 'Plan better road repairs.',
        description:
            'Coordinate rehabilitation and keep project details in one place.',
    },
    {
        source: new URL('./infrastructure-works.jpg', import.meta.url).href,
        fallback: worksIllustration,
        focus: '47% 53%',
        alt: 'A crew working around a yellow paver at a construction site.',
        title: 'Track progress from the field.',
        description:
            'Manage maintenance records and report work as it happens.',
    },
];
const photo = element('slide-photo');
const caption = element('slide-title').closest<HTMLElement>('.caption')!;
const preview = element('preview-screen');
const screen = element('sign-in-screen');
const dots = [...element('slide-position').querySelectorAll('button')];
const toggle = element<HTMLButtonElement>('toggle-slideshow');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const photos = slides.map((slide, index) => {
    const image = new Image();
    const label = dots[index].getAttribute('aria-label') ?? '';
    image.alt = slide.alt;
    image.draggable = false;
    image.decoding = 'async';
    image.fetchPriority = index === 0 ? 'high' : 'low';
    image.setAttribute('aria-hidden', 'true');
    image.style.setProperty('--photo-focus', slide.focus);
    image.src = slide.source;
    photo.append(image);
    const ready = image.decode().then(
        () => true,
        () => {
            image.src = slide.fallback;
            image.alt = '';

            return image.decode().then(
                () => true,
                () => false,
            );
        },
    );

    return { image, label, ready };
});
let playing = !reduced.matches;
let timer: number | undefined;
let currentSlide = -1;
let requestedSlide = 0;
let swipe: { id: number; x: number; y: number } | undefined;

function scheduleSlide() {
    window.clearTimeout(timer);

    if (playing && !preview.inert && !screen.hidden && !document.hidden) {
        timer = window.setTimeout(() => goToSlide(requestedSlide + 1), 10000);
    }
}

function setPlaying(value: boolean) {
    playing = value;
    toggle.setAttribute(
        'aria-label',
        playing ? 'Pause slideshow' : 'Play slideshow',
    );
    element('slideshow-play').toggleAttribute('hidden', playing);
    element('slideshow-pause').toggleAttribute('hidden', !playing);
    caption.setAttribute('aria-live', playing ? 'off' : 'polite');
    scheduleSlide();
}

function goToSlide(index: number) {
    requestedSlide = (index + slides.length) % slides.length;
    const next = requestedSlide;
    const target = photos[next];
    window.clearTimeout(timer);

    void target.ready.then((ready) => {
        if (next !== requestedSlide) {
            return;
        }

        // Commit the picture and its caption together, once the picture can paint.
        if (
            ready &&
            (currentSlide < 0 || !preview.inert) &&
            currentSlide !== next
        ) {
            currentSlide = next;
            const slide = slides[next];
            element('slide-label').textContent = target.label;
            element('slide-title').textContent = slide.title;
            element('slide-description').textContent = slide.description;
            photos.forEach(({ image }, position) => {
                const active = position === next;
                image.dataset.current = String(active);
                image.setAttribute('aria-hidden', String(!active));
                dots[position].setAttribute('aria-current', String(active));
            });
        }

        scheduleSlide();
    });
}

function choose(index: number) {
    setPlaying(false);
    goToSlide(index);
}

element('previous').addEventListener('click', () => choose(requestedSlide - 1));
element('next').addEventListener('click', () => choose(requestedSlide + 1));
toggle.addEventListener('click', () => setPlaying(!playing));
dots.forEach((button, index) =>
    button.addEventListener('click', () => choose(index)),
);
photo.addEventListener('pointerdown', (event) => {
    if (event.isPrimary && event.button === 0) {
        swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
        photo.setPointerCapture(event.pointerId);
    }
});
photo.addEventListener('pointerup', (event) => {
    if (swipe?.id !== event.pointerId) {
        return;
    }

    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    swipe = undefined;

    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        choose(requestedSlide + (dx < 0 ? 1 : -1));
    }
});
photo.addEventListener('lostpointercapture', () => {
    swipe = undefined;
});
reduced.addEventListener('change', (event) => {
    if (event.matches) {
        setPlaying(false);
    }
});
document.addEventListener('visibilitychange', scheduleSlide);
const slideshowVisibility = new MutationObserver(() => {
    if (preview.inert && currentSlide >= 0) {
        requestedSlide = currentSlide;
    }

    scheduleSlide();
});
slideshowVisibility.observe(preview, { attributeFilter: ['inert'] });
slideshowVisibility.observe(screen, { attributeFilter: ['hidden'] });
setPlaying(playing);
goToSlide(0);
window.addEventListener('jairoads-hosted-error', () => {
    if (location.hash !== '#field-reports') {
        showStatus(
            'The dashboard could not open. Check your connection and try again.',
            true,
        );
    }
});
window.addEventListener('online', renderConnection);
window.addEventListener('offline', renderConnection);
renderConnection();

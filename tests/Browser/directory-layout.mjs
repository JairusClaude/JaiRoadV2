// Runs inside Playwright's page context on both directory test suites.
export function directoryLayoutProblems() {
    const result = [];
    const close = (a, b) => Math.abs(a - b) <= 2;

    if (document.documentElement.scrollWidth > innerWidth + 2) {
        result.push('Viewport overflow');
    }

    if (innerWidth <= 767) {
        for (const head of document.querySelectorAll('.jr-page-head')) {
            let firstPanel = head.nextElementSibling;

            while (
                firstPanel &&
                !firstPanel.matches(
                    '.jr-directory-summary, .jr-directory-filter-panel, .jr-road-coverage-main-container',
                )
            ) {
                firstPanel = firstPanel.nextElementSibling;
            }

            if (!firstPanel) {
                continue;
            }

            const target =
                firstPanel.querySelector('.jr-directory-summary') || firstPanel;

            if (!target.getClientRects().length) {
                continue;
            }

            const gap =
                target.getBoundingClientRect().top -
                head.getBoundingClientRect().bottom;

            if (
                gap < 10 ||
                (head.nextElementSibling === firstPanel && gap > 16)
            ) {
                result.push('Hero-to-content gutter: ' + gap);
            }
        }
    }

    const summaries = document.querySelectorAll('.jr-directory-summary');

    for (const summary of summaries) {
        const cards = [...summary.children];
        const box = summary.getBoundingClientRect();

        for (const card of cards) {
            if (card.scrollWidth > card.clientWidth + 2) {
                result.push('Metric overflow');
            }
        }

        if (innerWidth <= 390 && cards.length === 3) {
            const [a, b, c] = cards.map((card) => card.getBoundingClientRect());

            if (
                !close(a.width, b.width) ||
                !close(a.top, b.top) ||
                !close(c.width, box.width - 2)
            ) {
                result.push('Metric imbalance');
            }
        }
    }

    for (const row of document.querySelectorAll(
        '.jr-directory-filter-panel .jr-filter-row',
    )) {
        const fields = [...row.children];

        if (innerWidth <= 390 && fields.length > 1 && fields.length % 2) {
            if (
                !close(
                    fields.at(-1).getBoundingClientRect().width,
                    row.getBoundingClientRect().width,
                )
            ) {
                result.push('Orphan filter');
            }
        }

        for (const field of fields) {
            const button = field.querySelector('[data-slot="select-trigger"]');

            if (
                !field.querySelector('.jr-directory-filter-label') ||
                !button ||
                button.getBoundingClientRect().height < 43
            ) {
                result.push('Filter touch/caption');
            }

            if (field.scrollWidth > field.clientWidth + 2) {
                result.push('Filter overflow');
            }
        }
    }

    return result;
}

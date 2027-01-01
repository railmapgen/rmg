import { RmgStyle } from '../constants/constants';
import { useRootSelector } from '../redux';
import { parseStationName } from '../util/station-name';

/**
 * Whether this engine recomputes the `middle`/`central` dominant-baseline
 * shift from a smaller tspan's own font size. Chromium does; WebKit keeps
 * the parent font size's shift, and also ignores an explicit
 * `dominant-baseline: alphabetic` on the tspan (verified in Safari iOS,
 * #860: the superscript became a subscript). Measured once with a probe
 * text: at 65% font size and `dy=-0.29em`, the `h` bottom sits about
 * 0.35em above the digit bottom when the shift is recomputed, and about
 * 0.20em when it is not. Defaults to the recomputing behaviour where
 * measurement is unavailable (tests, SSR).
 */
let recomputesBaselineShift: boolean | undefined;
const engineRecomputesBaselineShift = (): boolean => {
    if (recomputesBaselineShift !== undefined) return recomputesBaselineShift;
    // WebKit (Safari and every iOS browser) is known not to recompute;
    // the probe below covers other engines. The first UAT round relied
    // on the probe alone in Safari and it did not trigger.
    if (/AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg|jsdom/.test(navigator.userAgent)) {
        recomputesBaselineShift = false;
        return recomputesBaselineShift;
    }
    recomputesBaselineShift = true;
    try {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('width', '200');
        svg.setAttribute('height', '200');
        // Offscreen but rendered: WebKit may not measure a hidden SVG.
        svg.style.position = 'fixed';
        svg.style.left = '-1000px';
        svg.style.top = '0';
        svg.style.pointerEvents = 'none';
        const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        text.setAttribute('font-size', '100');
        text.setAttribute('dominant-baseline', 'middle');
        text.setAttribute('y', '100');
        text.textContent = '6';
        const tspan = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
        tspan.setAttribute('font-size', '65%');
        tspan.setAttribute('dy', '-0.29em');
        tspan.textContent = 'th';
        text.appendChild(tspan);
        svg.appendChild(text);
        document.body.appendChild(svg);
        const digit = text.getExtentOfChar(0);
        const h = text.getExtentOfChar(2);
        const raise = (digit.y + digit.height - (h.y + h.height)) / 100;
        recomputesBaselineShift = raise > 0.28;
        svg.remove();
    } catch {
        // Measurement unavailable: WebKit (Safari and every iOS browser)
        // is the engine known not to recompute.
        recomputesBaselineShift = !(
            /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg|jsdom/.test(navigator.userAgent)
        );
    }
    return recomputesBaselineShift;
};

/**
 * Renders a station name inside an SVG `<text>` element, turning `^{...}`
 * markup (see `util/station-name`) into raised, smaller `<tspan>`s.
 *
 * Proportions follow the Guangzhou Metro Line 12 signage for
 * `Jianshe 6^{th} Road`: the superscript is 65% of the name font size with
 * its baseline raised by 0.28em, so its top roughly aligns with the top of
 * the preceding digit. The following text restores the baseline.
 *
 * The raise depends on the style's dominant baseline. SHMetro and Shanghai
 * Suburban Railway leave names on the default alphabetic baseline, where a
 * plain `dy` raise is exact in every engine. The GZMTR/MTR style sheets
 * set `dominant-baseline: middle` on English names and `central` on
 * Chinese names; a smaller tspan inheriting that recomputes its baseline
 * offset from its own x-height (middle) or cap height (central) in
 * Chromium, landing about 0.09em (en) or 0.12em (zh) too high, so the
 * raise is reduced by that amount there. WebKit does not recompute the
 * offset, so on engines detected not to recompute, the raise is increased
 * by a further 0.08em — enough to match the alphabetic styles' height in
 * the same engine (verified against SHMetro in Safari iOS, #860), rather
 * than Chromium's height, which the alphabetic styles do not reach in
 * WebKit either. Chinese text is
 * detected by Han characters, matching how the zh/en classes are applied;
 * a name in the other script is off by at most the 0.03em difference
 * between the two compensations.
 *
 * Names without markup render as plain text, exactly as before, and the
 * superscript stays real text in the same `<text>` element so existing
 * `getBBox()` layout and text anchoring keep working.
 */
export default function SuperscriptText(props: { text?: string }) {
    const { text = '' } = props;
    const style = useRootSelector(state => state.param.style);
    const segments = parseStationName(text);
    if (!segments.some(segment => segment.superscript)) {
        return <>{text}</>;
    }
    // Han characters mark Chinese text, which uses the central baseline.
    const isChinese = /\p{Script=Han}/u.test(text);
    const middleOrCentral = style === RmgStyle.GZMTR || style === RmgStyle.MTR;
    let raise = middleOrCentral ? (isChinese ? 0.16 : 0.19) : 0.28;
    if (middleOrCentral && !engineRecomputesBaselineShift()) {
        raise += 0.08;
    }
    return (
        <>
            {segments.map((segment, i) =>
                segment.superscript ? (
                    // dy is relative to the tspan's own (65%) font size.
                    <tspan key={i} fontSize="65%" dy={`${(-raise / 0.65).toFixed(2)}em`}>
                        {segment.text}
                    </tspan>
                ) : (
                    <tspan key={i} dy={segments[i - 1]?.superscript ? `${raise.toFixed(2)}em` : undefined}>
                        {segment.text}
                    </tspan>
                )
            )}
        </>
    );
}

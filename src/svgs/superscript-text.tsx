import { RmgStyle } from '../constants/constants';
import { useRootSelector } from '../redux';
import { parseStationName } from '../util/station-name';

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
 * plain `dy` raise is exact. The GZMTR/MTR style sheets set
 * `dominant-baseline: middle` on English names and `central` on Chinese
 * names, shifting the baseline about 0.26em (middle) or 0.36em (central)
 * below the text `y`. A smaller tspan inheriting that baseline is not
 * portable: Chromium recomputes the shift from the tspan's own font size
 * (landing it higher), WebKit keeps the parent shift (landing it lower),
 * a difference of about 0.1em. So the superscript tspan is pinned to
 * `dominant-baseline: alphabetic` — its baseline then sits at the current
 * point in both engines — and `dy` only covers the difference between the
 * 0.28em raise and the parent shift; the following text restores by the
 * same amount. Chinese text is detected by Han characters, matching how
 * the zh/en classes are applied; a name in the other script is off by at
 * most the 0.1em difference between the two shifts.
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
    const parentShift = style === RmgStyle.GZMTR || style === RmgStyle.MTR ? (isChinese ? 0.36 : 0.26) : 0;
    const offset = 0.28 - parentShift;
    return (
        <>
            {segments.map((segment, i) =>
                segment.superscript ? (
                    // dy is relative to the tspan's own (65%) font size.
                    <tspan key={i} fontSize="65%" dominantBaseline="alphabetic" dy={`${(-offset / 0.65).toFixed(2)}em`}>
                        {segment.text}
                    </tspan>
                ) : (
                    <tspan key={i} dy={segments[i - 1]?.superscript ? `${offset.toFixed(2)}em` : undefined}>
                        {segment.text}
                    </tspan>
                )
            )}
        </>
    );
}

import { logger } from '@railmapgen/rmg-runtime';
import type { Translation } from '@railmapgen/rmg-translate';
import { memo, useEffect, useRef } from 'react';
import { Direction } from '../../../../constants/constants';
import SuperscriptText from '../../../superscript-text';

interface StationNameProps {
    stnName: Translation;
    onUpdate?: (bBox: SVGRect) => void;
    align?: Direction;
}

export const FONTS = ['MyriadPro-Semibold', 'Vegur-Bold', 'GenYoMinTW-SB'];

export default memo(
    function StationName(props: StationNameProps) {
        const { stnName, onUpdate, align } = props;
        const { zh: zhName = '', en: enName = '' } = stnName;

        const nameEl = useRef<SVGGElement>(null);

        const updateNameBBox = () => {
            if (nameEl.current && onUpdate) {
                onUpdate(nameEl.current.getBBox());
            }
        };

        useEffect(() => {
            const abortController = new AbortController();
            updateNameBBox();
            document.fonts
                .load(`12px ${FONTS.join(', ')}`, zhName + enName)
                .then(result => {
                    logger.debug(`Resolved ${result.length} FontFaces for ${zhName + enName}`, result);
                })
                .finally(() => {
                    setTimeout(() => {
                        if (!abortController.signal.aborted) {
                            updateNameBBox();
                        }
                    }, 100);
                });
            return () => {
                abortController.abort();
            };
        }, [JSON.stringify(stnName), align]);

        const getTextAnchor = (direction?: Direction) => {
            switch (direction) {
                case Direction.left:
                    return 'start';
                case Direction.right:
                    return 'end';
                default:
                    return 'middle';
            }
        };

        const getDy = (index: number) => 16 + 10 * index;

        return (
            <g ref={nameEl} textAnchor={getTextAnchor(align)}>
                <text className="rmg-name__zh" fontSize={18} transform="scale(1,0.97)">
                    <SuperscriptText text={zhName} />
                </text>

                {enName.split('\\').map((txt, i) => (
                    <text key={i} className="rmg-name__en" fontSize={10} dy={getDy(i)}>
                        <SuperscriptText text={txt} />
                    </text>
                ))}
            </g>
        );
    },
    (prevProps, nextProps) =>
        JSON.stringify(prevProps.stnName) === JSON.stringify(nextProps.stnName) && prevProps.align === nextProps.align
);

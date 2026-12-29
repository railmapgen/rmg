import { MonoColour } from '@railmapgen/rmg-palette-resources';
import {
    DEFAULT_LINE_ICON_BOX_HEIGHT,
    DEFAULT_LINE_ICON_BOX_WIDTH,
    GuangdongIntercityLineIcon,
    LineIcon,
} from '@railmapgen/svg-assets/gzmtr';
import type { SVGProps } from 'react';
import { type ExtendedInterchangeInfo, isGuangdongIntercity, type StationState } from '../../constants/constants';

export interface InterchangePosition {
    x: number;
    y: number;
}

const INTERCHANGE_GAP = 4;

export const getInterchangePositions = (
    count: number,
    columns: number,
    tickRotation: 0 | 180
): InterchangePosition[] => {
    const columnCount = Number.isFinite(columns) ? Math.max(1, Math.floor(columns)) : 1;

    return Array.from({ length: count }, (_, index) => {
        const row = Math.floor(index / columnCount);
        const rowStart = row * columnCount;
        const rowCount = Math.min(columnCount, count - rowStart);
        const column = index - rowStart;

        return {
            x: (column - (rowCount - 1) / 2) * (DEFAULT_LINE_ICON_BOX_WIDTH + INTERCHANGE_GAP),
            y: row === 0 ? 0 : row * (DEFAULT_LINE_ICON_BOX_HEIGHT + INTERCHANGE_GAP) * (tickRotation === 180 ? -1 : 1),
        };
    });
};

interface IntGroupProps {
    intInfos: ExtendedInterchangeInfo[];
    stnState: StationState;
    tickRotation: 0 | 180;
    columns: number;
    spanDigits?: boolean;
}

export default function IntGroup(props: IntGroupProps) {
    const positions = getInterchangePositions(props.intInfos.length, props.columns, props.tickRotation);

    return (
        <>
            <IntTicks strokeWidth={4} {...props} />
            <IntBoxs
                positions={positions}
                transform={`translate(0,${props.tickRotation === 180 ? -47 : 23})`}
                {...props}
            />
        </>
    );
}

const IntTicks = (props: IntGroupProps & SVGProps<SVGGElement>) => {
    const { intInfos, stnState, tickRotation, spanDigits, columns, ...others } = props;

    return (
        <g {...others}>
            {intInfos.map((info, i) => (
                <use
                    key={i}
                    xlinkHref="#inttick"
                    stroke={stnState === -1 ? '#aaa' : info.theme?.[2]}
                    transform={`translate(${-2 * (intInfos.length - 1) + 4 * i},0)rotate(${tickRotation})`}
                />
            ))}
        </g>
    );
};

const IntBoxs = (
    props: IntGroupProps & {
        positions: InterchangePosition[];
    } & SVGProps<SVGGElement>
) => {
    const { intInfos, tickRotation, stnState, spanDigits, positions, columns, ...other } = props;

    return (
        <g {...other}>
            {intInfos.map((info, i) => (
                <g
                    key={i}
                    transform={`translate(${(positions[i] ?? { x: 0, y: 0 }).x},${(positions[i] ?? { x: 0, y: 0 }).y})`}
                >
                    {isGuangdongIntercity(info) ? (
                        <GuangdongIntercityLineIcon
                            foregroundColour={info.theme?.[3] ?? MonoColour.white}
                            backgroundColour={info.theme?.[2] ?? '#aaaaaa'}
                            passed={stnState === -1}
                            classNames={{ zh: 'rmg-font__zh', en: 'rmg-font__en' }}
                        />
                    ) : (
                        <LineIcon
                            zhName={info.name[0]}
                            enName={info.name[1]}
                            foregroundColour={info.theme?.[3] ?? MonoColour.white}
                            backgroundColour={info.theme?.[2] ?? '#aaaaaa'}
                            passed={stnState === -1}
                            spanDigits={spanDigits}
                            classNames={{ digits: 'rmg-font__en', zh: 'rmg-font__zh', en: 'rmg-font__en' }}
                        />
                    )}
                </g>
            ))}
        </g>
    );
};

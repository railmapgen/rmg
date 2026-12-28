import type { Theme } from '@railmapgen/rmg-palette-resources';
import { MidpointStation, StationNumber } from '@railmapgen/svg-assets/gzmtr';
import { useEffect, useRef, useState } from 'react';
import { Services, StationState } from '../../constants/constants';
import { useRootSelector } from '../../redux';
import IntGroup from './interchange';
import StationNameWrapper from './station-name/station-name-wrapper';

interface Props {
    stnId: string;
    stnState: StationState;
    stnY: number;
}

export default function Station(props: Props) {
    const { stnId, stnState, stnY } = props;

    const {
        theme,
        line_name: lineName,
        line_num: lineNumber,
        spanLineNum,
        stn_list,
        loop,
        loop_info: { midpoint_station, clockwise },
    } = useRootSelector(store => store.param);
    const stnInfo = stn_list[stnId];
    const isMidpoint = midpoint_station === stnId;

    const [nameBBox, setNameBBox] = useState({ height: 0 } as DOMRect);
    const stationNameEl = useRef<SVGGElement>(null);
    useEffect(() => {
        if (stationNameEl.current) {
            setNameBBox(stationNameEl.current.getBBox());
        }
    }, [stationNameEl.current, stnY, stnInfo.localisedName, stnInfo.localisedSecondaryName, stnInfo.services]);

    const isNameShift = stnInfo.parents.length === 2 || stnInfo.children.length === 2;
    const tickRotation =
        stnY > 0
            ? 180
            : stnInfo.parents.indexOf(stnInfo.branch?.left?.[1] || '') === 1 ||
                stnInfo.children.indexOf(stnInfo.branch?.right?.[1] || '') === 1
              ? 180
              : 0;
    const nameENLns = stnInfo.localisedName.en?.split('\\')?.length ?? 1;
    const nameDX = isNameShift
        ? tickRotation === 180
            ? 16 + (nameENLns - 1) * 12 * Math.cos(-45)
            : -9
        : tickRotation === 180
          ? -6
          : (25 + (nameENLns - 1) * 15) * Math.cos(-45);

    const midpointDY = stnY > 0 ? nameBBox.height + 23 : -nameBBox.height - 23;

    return (
        <>
            <IntGroup
                intInfos={
                    isNameShift
                        ? [
                              {
                                  theme: [
                                      theme[0],
                                      theme[1],
                                      'var(--rmg-theme-colour)',
                                      'var(--rmg-theme-fg)',
                                  ] as unknown as Theme,
                                  name: lineName,
                              },
                              ...(stnInfo.transfer.groups[0].lines ?? []),
                          ]
                        : (stnInfo.transfer.groups[0].lines ?? [])
                }
                stnState={loop ? StationState.FUTURE : stnState}
                tickRotation={tickRotation}
                columns={stnInfo.int_cols ?? 1}
                spanDigits={spanLineNum}
            />
            <StationNumber
                lineNum={lineNumber}
                stnNum={stnInfo.num}
                strokeColour={theme[2]}
                classNames={{ digits: 'rmg-name__zh' }}
                passed={stnState === -1}
                alwaysShowColouredBorder={loop}
                bolderBorder
                useSameScale
            />
            <g ref={stationNameEl} transform={`translate(${-nameDX},0)`}>
                <StationNameWrapper
                    primaryName={stnInfo.localisedName}
                    secondaryName={stnInfo.localisedSecondaryName}
                    stationState={stnState}
                    flipped={tickRotation === 180}
                    express={stnInfo.services.includes(Services.express)}
                    noServiceType={!stnInfo.services.length ? stnInfo.noServiceType : undefined}
                    noServiceWithBorder={stnInfo.noServiceWithBorder}
                />
            </g>
            {isMidpoint && (
                <MidpointStation
                    transform={`translate(0,${midpointDY})`}
                    clockwise={clockwise}
                    anchorAt={stnY > 0 ? 'text' : 'circle'}
                />
            )}
        </>
    );
}

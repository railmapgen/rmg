import { Paper, Stack, Text } from '@mantine/core';
import type { ColourHex } from '@railmapgen/rmg-palette-resources';
import { useTranslation } from 'react-i18next';
import GzmtrStationCode from '../common/gzmtr-station-code';
import classes from './auto-num-preview.module.css';
import { PreviewNodeView } from './preview-node';

export type AutoNumPreviewCell =
    | { kind: 'station'; key: string; stationNumber: string; lines: string[] }
    | { kind: 'collapsed'; key: string; count: number };

export interface AutoNumPreviewData {
    lineNumber: string;
    lineColour: ColourHex;
    cells: AutoNumPreviewCell[];
    /** Branch continues to endpoint stations that are not renumbered. */
    dashedBefore: boolean;
    dashedAfter: boolean;
}

interface AutoNumPreviewProps {
    /** Preview data, or null when inputs are invalid or nothing to renumber. */
    data: AutoNumPreviewData | null;
}

/**
 * Preview of station auto numbering as a chain diagram, using the GZMTR
 * station code pill as the node instead of a circle, so users see the exact
 * codes that will be applied.
 */
export default function AutoNumPreview(props: AutoNumPreviewProps) {
    const { data } = props;
    const { t } = useTranslation();

    if (!data) {
        return (
            <Paper withBorder p="xs" role="group" aria-label={t('AddStationModal.preview')}>
                <Text size="sm" c="dimmed" ta="center">
                    {t('AutoNumModal.previewPlaceholder')}
                </Text>
            </Paper>
        );
    }

    const { lineNumber, lineColour, cells, dashedBefore, dashedAfter } = data;
    const cellCount = cells.length;
    const halfCell = `${100 / (cellCount * 2)}%`;
    const collapsedIndex = cells.findIndex(cell => cell.kind === 'collapsed');

    return (
        <Paper withBorder p="xs" role="group" aria-label={t('AddStationModal.preview')}>
            <div className={classes.chain} style={{ ['--auto-num-track-color' as any]: lineColour }}>
                <div className={classes.track} style={{ left: halfCell, right: halfCell }} />
                {collapsedIndex >= 0 && (
                    <div
                        className={`${classes.track} ${classes['track-dashed']}`}
                        style={{
                            left: `${(collapsedIndex * 100) / cellCount}%`,
                            right: `${((cellCount - collapsedIndex - 1) * 100) / cellCount}%`,
                        }}
                    />
                )}
                {dashedBefore && (
                    <div
                        className={`${classes.track} ${classes['track-dashed']}`}
                        style={{ left: 0, width: halfCell }}
                    />
                )}
                {dashedAfter && (
                    <div
                        className={`${classes.track} ${classes['track-dashed']}`}
                        style={{ right: 0, width: halfCell }}
                    />
                )}

                {cells.map(cell => (
                    <div key={cell.key} className={classes.cell}>
                        {cell.kind === 'collapsed' ? (
                            <div className={classes.collapsed}>
                                <PreviewNodeView lines={[`×${cell.count}`]} kind="context" />
                            </div>
                        ) : (
                            <Stack gap={4} align="center" className={classes.station}>
                                <GzmtrStationCode
                                    lineNumber={lineNumber}
                                    stationNumber={cell.stationNumber}
                                    lineColour={lineColour}
                                />
                                <Stack gap={0} align="center" className={classes.labels}>
                                    {cell.lines.map((line, index) => (
                                        <Text
                                            key={index}
                                            size="xs"
                                            lh={1.3}
                                            ta="center"
                                            truncate
                                            className={classes.label}
                                        >
                                            {line}
                                        </Text>
                                    ))}
                                </Stack>
                            </Stack>
                        )}
                    </div>
                ))}
            </div>
        </Paper>
    );
}

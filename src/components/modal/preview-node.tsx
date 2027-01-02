import { Indicator, Stack, Text, ThemeIcon } from '@mantine/core';
import type { TFunction } from 'i18next';
import { MdClose, MdOutlineAdd } from 'react-icons/md';
import { stripStationNameMarkup } from '../../util/station-name';
import classes from './preview-node.module.css';

export type PreviewNodeKind = 'context' | 'existing' | 'new' | 'terminus' | 'delete';

interface PreviewNodeViewProps {
    /** Label lines, e.g. Chinese name then English name for existing stations. */
    lines: string[];
    kind: PreviewNodeKind;
    /** Labels sit on the outer side of the diagram to avoid the other row. */
    labelPosition?: 'above' | 'below';
    /** Override node colour, e.g. coloured sections in swap preview. */
    colour?: string;
}

/**
 * One station node in a modal preview diagram: existing stations are solid
 * ThemeIcon nodes, new stations are outlined nodes with a pulsing Mantine
 * Indicator (`processing`, which respects reduced-motion settings).
 * Shared by the add station and new branch previews.
 */
export function PreviewNodeView(props: PreviewNodeViewProps) {
    const { lines, kind, labelPosition = 'below', colour } = props;

    const dot = (
        <div className={classes['dot-row']}>
            {kind === 'delete' ? (
                <ThemeIcon size={26} radius="xl" color="red" variant="filled" aria-hidden>
                    <MdClose size={16} />
                </ThemeIcon>
            ) : kind === 'new' ? (
                <Indicator processing size={8} offset={2} aria-hidden className={classes.indicator}>
                    <ThemeIcon size={26} radius="xl" variant="outline" className={classes['new-dot']} aria-hidden>
                        <MdOutlineAdd size={16} />
                    </ThemeIcon>
                </Indicator>
            ) : (
                <ThemeIcon
                    size={kind === 'existing' ? 20 : 14}
                    radius="xl"
                    color={kind === 'terminus' ? undefined : 'gray'}
                    variant="filled"
                    style={colour ? { backgroundColor: colour } : undefined}
                    className={
                        kind === 'context'
                            ? `${classes['grey-dot']} ${classes['context-dot']}`
                            : kind === 'existing' && !colour
                              ? classes['grey-dot']
                              : undefined
                    }
                    aria-hidden
                />
            )}
        </div>
    );

    const labels = (
        <Stack
            gap={0}
            align="center"
            className={`${classes.labels} ${labelPosition === 'above' ? classes['labels-above'] : ''}`}
        >
            {lines.map((line, index) => (
                <Text
                    key={index}
                    size="xs"
                    lh={1.3}
                    ta="center"
                    truncate
                    className={classes.label}
                    c={kind === 'context' ? 'dimmed' : undefined}
                    fw={kind === 'new' || kind === 'delete' ? 600 : undefined}
                >
                    {line}
                </Text>
            ))}
        </Stack>
    );

    return (
        <Stack gap={4} align="center" className={classes.node}>
            {labelPosition === 'above' ? (
                <>
                    {labels}
                    {dot}
                </>
            ) : (
                <>
                    {dot}
                    {labels}
                </>
            )}
        </Stack>
    );
}

/** Preview label lines for a station: Chinese first, English second. */
export function stationPreviewLines(
    t: TFunction,
    stationList: Record<string, { localisedName: { zh?: string; en?: string } }>,
    id: string
): string[] {
    if (id === 'linestart') return [t('AddStationModal.lineStart')];
    if (id === 'lineend') return [t('AddStationModal.lineEnd')];
    const name = stationList[id]?.localisedName;
    return name ? [name.zh, name.en].filter((line): line is string => !!line).map(stripStationNameMarkup) : [id];
}

import { Badge, Group, Indicator, Paper, Stack, Text, ThemeIcon } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { MdOutlineAdd } from 'react-icons/md';
import classes from './add-station-preview.module.css';

export interface PreviewNode {
    key: string;
    label: string;
    kind: 'context' | 'existing' | 'new' | 'ellipsis';
}

interface AddStationPreviewProps {
    /** Nodes in line order, or null when no insertion range is selected. */
    nodes: PreviewNode[] | null;
    /** Total new stations, shown as a badge when they are collapsed. */
    newCount: number;
}

/**
 * Preview of an insertion as a simple chain diagram: existing stations are
 * solid ThemeIcon nodes, new stations are outlined nodes with a pulsing
 * Mantine Indicator (`processing`, which respects reduced-motion settings).
 * Stepper/Timeline were considered but not used: Stepper steps are buttons
 * with completed/active semantics, and Timeline is vertical only.
 */
export default function AddStationPreview(props: AddStationPreviewProps) {
    const { nodes, newCount } = props;
    const { t } = useTranslation();

    if (!nodes) {
        return (
            <Paper withBorder p="xs" role="group" aria-label={t('AddStationModal.preview')}>
                <Text size="sm" c="dimmed" ta="center">
                    {t('AddStationModal.previewPlaceholder')}
                </Text>
            </Paper>
        );
    }

    const newNodesShown = nodes.filter(node => node.kind === 'new').length;
    const isCollapsed = newCount > newNodesShown;
    const lastNewKey = nodes.filter(node => node.kind === 'new').at(-1)?.key;

    return (
        <Paper withBorder p="xs" role="group" aria-label={t('AddStationModal.preview')}>
            <Group className={classes.chain} gap={0} wrap="nowrap" align="flex-start">
                {nodes.map(node => (
                    <Stack
                        key={node.key}
                        className={node.kind === 'ellipsis' ? classes.ellipsis : classes.node}
                        gap={4}
                        align="center"
                    >
                        <div className={classes['dot-row']}>
                            {node.kind === 'ellipsis' ? (
                                <Text size="sm" c="dimmed" aria-hidden>
                                    …
                                </Text>
                            ) : node.kind === 'new' ? (
                                <Indicator processing size={8} offset={2} aria-hidden>
                                    <ThemeIcon
                                        size={26}
                                        radius="xl"
                                        variant="outline"
                                        className={classes['new-dot']}
                                        aria-hidden
                                    >
                                        <MdOutlineAdd size={16} />
                                    </ThemeIcon>
                                </Indicator>
                            ) : (
                                <ThemeIcon
                                    size={node.kind === 'existing' ? 20 : 14}
                                    radius="xl"
                                    color="gray"
                                    variant="filled"
                                    className={node.kind === 'context' ? classes['context-dot'] : undefined}
                                    aria-hidden
                                />
                            )}
                        </div>
                        {node.kind !== 'ellipsis' && (
                            <Text
                                size="xs"
                                ta="center"
                                truncate
                                className={classes.label}
                                c={node.kind === 'context' ? 'dimmed' : undefined}
                                fw={node.kind === 'new' ? 600 : undefined}
                            >
                                {node.label}
                            </Text>
                        )}
                        {node.kind === 'new' && isCollapsed && node.key === lastNewKey && (
                            <Badge size="xs" variant="light">
                                {`×${newCount}`}
                            </Badge>
                        )}
                    </Stack>
                ))}
            </Group>
        </Paper>
    );
}

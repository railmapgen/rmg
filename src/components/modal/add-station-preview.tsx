import { Badge, Group, Paper, Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import classes from './add-station-preview.module.css';
import { type PreviewNodeKind, PreviewNodeView } from './preview-node';

export interface PreviewNode {
    key: string;
    /** Label lines, e.g. Chinese name then English name for existing stations. */
    lines: string[];
    kind: PreviewNodeKind;
    /** Line continues beyond this node towards the start: dashed outer segment. */
    dashedBefore?: boolean;
    /** Line continues beyond this node towards the end: dashed outer segment. */
    dashedAfter?: boolean;
    /** Override node colour, e.g. the moved station in move preview. */
    colour?: string;
}

interface AddStationPreviewProps {
    /** Nodes in line order, or null when no insertion range is selected. */
    nodes: PreviewNode[] | null;
    /** Total new stations, shown as a badge when they are collapsed. */
    newCount: number;
    /** Placeholder text when no range is selected. */
    placeholder?: string;
}

/**
 * Preview of an insertion as a simple chain diagram. Stepper/Timeline were
 * considered but not used: Stepper steps are buttons with completed/active
 * semantics, and Timeline is vertical only.
 */
export default function AddStationPreview(props: AddStationPreviewProps) {
    const { nodes, newCount, placeholder } = props;
    const { t } = useTranslation();

    if (!nodes) {
        return (
            <Paper withBorder p="xs" role="group" aria-label={t('AddStationModal.preview')}>
                <Text size="sm" c="dimmed" ta="center">
                    {placeholder ?? t('AddStationModal.previewPlaceholder')}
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
                        className={[
                            classes.node,
                            node.dashedBefore ? classes['dashed-before'] : '',
                            node.dashedAfter ? classes['dashed-after'] : '',
                        ].join(' ')}
                        gap={4}
                        align="center"
                    >
                        <PreviewNodeView lines={node.lines} kind={node.kind} colour={node.colour} />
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

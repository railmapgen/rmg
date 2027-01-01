import { Button, Group, Modal, NativeSelect, Notification, Stack } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdOutlineClose } from 'react-icons/md';
import useBranchOptions from '../../hooks/use-branch-options';
import { useRootDispatch, useRootSelector } from '../../redux';
import { removeInvalidColineOnRemoveStation } from '../../redux/param/coline-action';
import { moveStationToBranch } from '../../redux/param/move-station-action';
import { stationNameLabel } from '../../util/station-name';
import AddStationPreview, { type PreviewNode } from './add-station-preview';
import classes from './common-modal.module.css';
import { stationPreviewLines } from './preview-node';

interface MoveStationModalProps {
    isOpen: boolean;
    onClose: () => void;
}

/**
 * Move the selected station to another position in any branch.
 * The preview shows the target gap with the station inserted, like
 * adding a station; the original position is not shown, as it may be
 * far away.
 */
export default function MoveStationModal(props: MoveStationModalProps) {
    const { isOpen, onClose } = props;
    const { t } = useTranslation();
    const dispatch = useRootDispatch();

    const { selectedBranch, selectedStation } = useRootSelector(state => state.app);
    const stationList = useRootSelector(state => state.param.stn_list);
    const branches = useRootSelector(state => state.helper.branches);

    // Selected target edge as `${from}|${to}` (station IDs never contain |).
    const [where, setWhere] = useState(selectedBranch);
    const [range, setRange] = useState('');
    const [error, setError] = useState(false);

    useEffect(() => {
        if (isOpen) setWhere(selectedBranch);
        if (!isOpen) {
            setRange('');
            setError(false);
        }
    }, [isOpen, selectedBranch]);

    const branch = branches[where] ?? [];
    const branchOptions = useBranchOptions();

    const stationLabel = (id: string) => {
        if (id === 'linestart') return t('AddStationModal.lineStart');
        if (id === 'lineend') return t('AddStationModal.lineEnd');
        const name = stationList[id]?.localisedName;
        return name ? stationNameLabel(name) : id;
    };

    const rangeOptions = [
        { value: '', label: t('AddStationModal.pleaseSelect'), disabled: true },
        ...branch.slice(0, -1).flatMap((from, index) => {
            const to = branch[index + 1];
            // Gaps touching the station itself are no-ops.
            if (from === selectedStation || to === selectedStation) return [];
            return [{ value: `${from}|${to}`, label: `${stationLabel(from)} - ${stationLabel(to)}` }];
        }),
    ];

    const [from, to] = range.split('|');
    const fromIndex = branch.indexOf(from);
    const isRangeValid =
        !!from && !!to && from !== selectedStation && to !== selectedStation && branch[fromIndex + 1] === to;

    // Preview from the resulting order around the moved station.
    const previewNodes: PreviewNode[] | null = isRangeValid
        ? (() => {
              const result = branch.filter(id => id !== selectedStation);
              result.splice(result.indexOf(to), 0, selectedStation);
              const index = result.indexOf(selectedStation);
              const node = (id: string, kind: PreviewNode['kind'], extra?: Partial<PreviewNode>): PreviewNode => ({
                  key: `${kind}-${id}`,
                  lines: stationPreviewLines(t, stationList, id),
                  kind,
                  ...extra,
              });
              return [
                  ...(index > 1 ? [node(result[index - 2], 'context', { dashedBefore: index > 2 })] : []),
                  node(result[index - 1], 'existing'),
                  node(selectedStation, 'existing', { colour: 'var(--mantine-primary-color-filled)' }),
                  node(result[index + 1], 'existing'),
                  ...(index + 2 < result.length
                      ? [node(result[index + 2], 'context', { dashedAfter: index + 3 < result.length })]
                      : []),
              ];
          })()
        : null;

    const handleSubmit = () => {
        // Same coline cleanup as deleting: a coline endpoint moving away
        // invalidates that coline.
        dispatch(removeInvalidColineOnRemoveStation(selectedStation));
        if (dispatch(moveStationToBranch(selectedStation, where, from, to))) {
            onClose();
        } else {
            setError(true);
        }
    };

    return (
        <Modal opened={isOpen} onClose={onClose} title={t('MoveStationModal.title')}>
            {error && (
                <Notification icon={<MdOutlineClose />} color="red" withCloseButton={false} mb="xs">
                    {t('MoveStationModal.error')}
                </Notification>
            )}

            <Stack>
                <NativeSelect
                    label={t('AddStationModal.where')}
                    value={where}
                    data={branchOptions}
                    onChange={({ currentTarget: { value } }) => {
                        setWhere(Number(value));
                        setRange('');
                    }}
                    className={classes['mw-full']}
                />
                <NativeSelect
                    label={t('AddStationModal.between')}
                    value={range}
                    data={rangeOptions}
                    onChange={({ currentTarget: { value } }) => setRange(value)}
                    className={classes['mw-full']}
                />

                <AddStationPreview
                    nodes={previewNodes}
                    newCount={0}
                    placeholder={t('MoveStationModal.previewPlaceholder')}
                />

                <Group className={classes.footer}>
                    <Button onClick={handleSubmit} disabled={!isRangeValid}>
                        {t('Confirm')}
                    </Button>
                </Group>
            </Stack>
        </Modal>
    );
}

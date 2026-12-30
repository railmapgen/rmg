import { Button, Group, Modal, NativeSelect, Notification, NumberInput, Stack } from '@mantine/core';
import rmgRuntime from '@railmapgen/rmg-runtime';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdOutlineClose } from 'react-icons/md';
import { Events, SidePanelMode } from '../../constants/constants';
import useBranchOptions from '../../hooks/use-branch-options';
import { useRootDispatch, useRootSelector } from '../../redux';
import { setSelectedStation, setSidePanelMode } from '../../redux/app/app-slice';
import { addStationsBetween, MAX_STATIONS_TO_ADD } from '../../redux/param/add-station-action';
import AddStationPreview, { type PreviewNode } from './add-station-preview';
import classes from './common-modal.module.css';

/** New stations shown individually in the preview before collapsing to a badge. */
const MAX_PREVIEW_NEW_NODES = 3;

interface AddStationModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export default function AddStationModal(props: AddStationModalProps) {
    const { isOpen, onClose } = props;
    const { t } = useTranslation();
    const dispatch = useRootDispatch();

    const selectedBranch = useRootSelector(state => state.app.selectedBranch);
    const { style, stn_list: stationList } = useRootSelector(state => state.param);
    const branches = useRootSelector(state => state.helper.branches);

    const [where, setWhere] = useState(selectedBranch);
    // Selected insertion edge as `${from}|${to}` (station IDs never contain |).
    const [range, setRange] = useState('');
    const [count, setCount] = useState('1');
    const [error, setError] = useState(false);

    const branchOptions = useBranchOptions();

    useEffect(() => {
        setWhere(selectedBranch);
        setRange('');
        setCount('1');
        setError(false);
    }, [selectedBranch]);

    useEffect(() => {
        if (!isOpen) {
            setError(false);
            setRange('');
            setCount('1');
        }
    }, [isOpen]);

    const branch = branches[Number(where)] ?? [];

    const stationLabel = (id: string) => {
        if (id === 'linestart') return t('AddStationModal.lineStart');
        if (id === 'lineend') return t('AddStationModal.lineEnd');
        const name = stationList[id]?.localisedName;
        return name ? `${name.zh}/${name.en}` : id;
    };

    /** Preview label lines: Chinese first, English second. */
    const stationLines = (id: string): string[] => {
        if (id === 'linestart') return [t('AddStationModal.lineStart')];
        if (id === 'lineend') return [t('AddStationModal.lineEnd')];
        const name = stationList[id]?.localisedName;
        return name ? [name.zh, name.en].filter((line): line is string => !!line) : [id];
    };

    const rangeOptions = [
        { value: '', label: t('AddStationModal.pleaseSelect'), disabled: true },
        ...branch.slice(0, -1).map((from, index) => {
            const to = branch[index + 1];
            return {
                value: `${from}|${to}`,
                label: `${stationLabel(from)} - ${stationLabel(to)}`,
            };
        }),
    ];

    const [from, to] = range.split('|');
    const fromIndex = branch.indexOf(from);
    const isRangeValid = !!from && !!to && fromIndex >= 0 && branch[fromIndex + 1] === to;

    const stationCount = Number(count);
    const isCountValid = Number.isInteger(stationCount) && stationCount >= 1 && stationCount <= MAX_STATIONS_TO_ADD;

    const previewNodes: PreviewNode[] | null = isRangeValid
        ? [
              ...(fromIndex > 0
                  ? [
                        {
                            key: `context-${branch[fromIndex - 1]}`,
                            lines: stationLines(branch[fromIndex - 1]),
                            kind: 'context' as const,
                            dashedBefore: fromIndex > 1,
                        },
                    ]
                  : []),
              { key: `existing-${from}`, lines: stationLines(from), kind: 'existing' as const },
              ...Array.from({ length: isCountValid ? Math.min(stationCount, MAX_PREVIEW_NEW_NODES) : 0 }, (_, i) => ({
                  key: `new-${i}`,
                  lines: [t('AddStationModal.newStation')],
                  kind: 'new' as const,
              })),
              { key: `existing-${to}`, lines: stationLines(to), kind: 'existing' as const },
              ...(fromIndex + 2 < branch.length
                  ? [
                        {
                            key: `context-${branch[fromIndex + 2]}`,
                            lines: stationLines(branch[fromIndex + 2]),
                            kind: 'context' as const,
                            dashedAfter: fromIndex + 3 < branch.length,
                        },
                    ]
                  : []),
          ]
        : null;

    const handleSelectWhere = (value: number) => {
        setWhere(value);
        setRange('');
    };

    const handleSubmit = () => {
        const result = dispatch(addStationsBetween(where, from, to, stationCount));
        if (result) {
            onClose();

            // Select the first new station in line order, so renaming can
            // continue forwards along the line.
            dispatch(setSelectedStation(result[0]));
            dispatch(setSidePanelMode(SidePanelMode.STATION));
        } else {
            setError(true);
        }
        rmgRuntime.event(Events.ADD_STATION, { style, branchIndex: where, count: stationCount, success: !!result });
    };

    return (
        <Modal opened={isOpen} onClose={onClose} title={t('AddStationModal.title')}>
            {error && (
                <Notification icon={<MdOutlineClose />} color="red" withCloseButton={false} mb="xs">
                    {t('AddStationModal.error')}
                </Notification>
            )}

            <Stack>
                <Group className={classes.body}>
                    <NativeSelect
                        label={t('AddStationModal.where')}
                        value={where}
                        data={branchOptions}
                        onChange={({ currentTarget: { value } }) => handleSelectWhere(Number(value))}
                        className={classes['mw-full']}
                    />
                    <NativeSelect
                        label={t('AddStationModal.between')}
                        value={range}
                        data={rangeOptions}
                        onChange={({ currentTarget: { value } }) => setRange(value)}
                        className={classes['mw-full']}
                    />
                    <NumberInput
                        label={t('AddStationModal.count')}
                        value={count}
                        min={1}
                        max={MAX_STATIONS_TO_ADD}
                        allowDecimal={false}
                        onChange={value => setCount(String(value))}
                    />
                </Group>

                <AddStationPreview nodes={previewNodes} newCount={isCountValid ? stationCount : 0} />

                <Group className={classes.footer}>
                    <Button onClick={handleSubmit} disabled={!isRangeValid || !isCountValid}>
                        {t('Confirm')}
                    </Button>
                </Group>
            </Stack>
        </Modal>
    );
}

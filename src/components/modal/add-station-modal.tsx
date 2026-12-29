import { Button, Group, Modal, NativeSelect, Notification, NumberInput, Stack } from '@mantine/core';
import { RMLabelledSegmentedControl } from '@railmapgen/mantine-components';
import rmgRuntime from '@railmapgen/rmg-runtime';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdOutlineClose } from 'react-icons/md';
import { Events, SidePanelMode } from '../../constants/constants';
import useBranchOptions from '../../hooks/use-branch-options';
import { useRootDispatch, useRootSelector } from '../../redux';
import { setSelectedStation, setSidePanelMode } from '../../redux/app/app-slice';
import { addStationsToExistingBranch, MAX_STATIONS_TO_ADD } from '../../redux/param/add-station-action';
import classes from './common-modal.module.css';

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
    const [preposition, setPreposition] = useState<'before' | 'after'>('before');
    const [pivot, setPivot] = useState('');
    const [count, setCount] = useState('1');
    const [error, setError] = useState(false);

    const branchOptions = useBranchOptions();

    useEffect(() => {
        setWhere(selectedBranch);
        setPivot('');
        setCount('1');
        setError(false);
    }, [selectedBranch]);

    useEffect(() => {
        if (!isOpen) {
            setError(false);
            setPivot('');
            setCount('1');
        }
    }, [isOpen]);

    const selectableStations = branches[Number(where)]?.slice(1, -1) ?? [];
    const stationOptions = [
        { value: '', label: t('AddStationModal.pleaseSelect'), disabled: true },
        ...selectableStations.map(id => ({
            value: id,
            label: `${stationList[id]?.localisedName.zh}/${stationList[id]?.localisedName.en}`,
        })),
    ];

    const handleSelectWhere = (value: number) => {
        setWhere(value);
        setPivot('');
    };

    const stationCount = Number(count);
    const isCountValid = Number.isInteger(stationCount) && stationCount >= 1 && stationCount <= MAX_STATIONS_TO_ADD;

    const handleSubmit = () => {
        const result = dispatch(addStationsToExistingBranch(where, preposition, pivot, stationCount));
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
                    <NumberInput
                        label={t('AddStationModal.count')}
                        value={count}
                        min={1}
                        max={MAX_STATIONS_TO_ADD}
                        allowDecimal={false}
                        onChange={value => setCount(String(value))}
                    />
                    <RMLabelledSegmentedControl
                        label={t('AddStationModal.preposition')}
                        value={preposition}
                        data={[
                            { value: 'before', label: t('AddStationModal.before') },
                            { value: 'after', label: t('AddStationModal.after') },
                        ]}
                        onChange={value => setPreposition(value as 'before' | 'after')}
                    />
                    <NativeSelect
                        label={t('AddStationModal.pivot')}
                        value={pivot}
                        data={stationOptions}
                        onChange={({ currentTarget: { value } }) => setPivot(value)}
                    />
                </Group>

                <Group className={classes.footer}>
                    <Button
                        onClick={handleSubmit}
                        disabled={!pivot || !selectableStations.includes(pivot) || !isCountValid}
                    >
                        {t('Confirm')}
                    </Button>
                </Group>
            </Stack>
        </Modal>
    );
}

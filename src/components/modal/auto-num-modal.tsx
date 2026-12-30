import { Button, Group, Modal, NativeSelect, NumberInput, Stack } from '@mantine/core';
import rmgRuntime from '@railmapgen/rmg-runtime';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Events } from '../../constants/constants';
import useBranchOptions from '../../hooks/use-branch-options';
import { useRootDispatch, useRootSelector } from '../../redux';
import { autoNumbering } from '../../redux/param/action';
import AutoNumPreview, { type AutoNumPreviewCell, type AutoNumPreviewData } from './auto-num-preview';
import classes from './common-modal.module.css';
import { stationPreviewLines } from './preview-node';

interface AutoNumModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export default function AutoNumModal(props: AutoNumModalProps) {
    const { isOpen, onClose } = props;
    const { t } = useTranslation();
    const dispatch = useRootDispatch();

    const selectedBranch = useRootSelector(state => state.app.selectedBranch);
    const { line_num: lineNumber, theme, stn_list: stationList } = useRootSelector(state => state.param);
    const branches = useRootSelector(state => state.helper.branches);

    const [where, setWhere] = useState(selectedBranch);
    const [from, setFrom] = useState('1');
    const [maxLength, setMaxLength] = useState('2');
    const [sort, setSort] = useState<'asc' | 'desc'>('asc');

    const branchOptions = useBranchOptions();

    useEffect(() => {
        setWhere(selectedBranch);
    }, [selectedBranch]);

    const handleSubmit = () => {
        dispatch(autoNumbering(where, Number(from), Number(maxLength), sort));
        onClose();
        rmgRuntime.event(Events.AUTO_NUMBERING, {});
    };

    const isSubmitDisabled = !from || !maxLength || Number.isNaN(Number(from)) || Number.isNaN(Number(maxLength));

    const branch = branches[where] ?? [];
    // Mirror autoNumbering: endpoints are not renumbered.
    const renumbered = branch.slice(1, -1);
    const stationCell = (id: string, idx: number): AutoNumPreviewCell => ({
        kind: 'station',
        key: id,
        stationNumber: (Number(from) + idx * (sort === 'desc' ? -1 : 1)).toString().padStart(Number(maxLength), '0'),
        lines: stationPreviewLines(t, stationList, id),
    });
    const previewData: AutoNumPreviewData | null =
        !isSubmitDisabled && renumbered.length > 0
            ? {
                  lineNumber,
                  lineColour: theme[2],
                  cells:
                      renumbered.length <= 5
                          ? renumbered.map(stationCell)
                          : [
                                ...renumbered.slice(0, 2).map(stationCell),
                                { kind: 'collapsed' as const, key: 'collapsed', count: renumbered.length - 4 },
                                ...renumbered.slice(-2).map((id, i) => stationCell(id, renumbered.length - 2 + i)),
                            ],
                  dashedBefore: branch.length > 0 && branch[0] !== 'linestart',
                  dashedAfter: branch.length > 0 && branch[branch.length - 1] !== 'lineend',
              }
            : null;

    return (
        <Modal opened={isOpen} onClose={onClose} title={t('AutoNumModal.title')}>
            <Stack>
                <Group className={classes.body}>
                    <NativeSelect
                        label={t('AutoNumModal.where')}
                        value={where}
                        data={branchOptions}
                        onChange={({ currentTarget: { value } }) => setWhere(Number(value))}
                    />
                    <NumberInput
                        label={t('AutoNumModal.from')}
                        value={from}
                        onChange={value => setFrom(String(value))}
                    />
                    <NumberInput
                        label={t('AutoNumModal.maxLength')}
                        value={maxLength}
                        onChange={value => setMaxLength(String(value))}
                    />
                    <NativeSelect
                        label={t('AutoNumModal.sort')}
                        value={sort}
                        data={[
                            { value: 'asc', label: t('AutoNumModal.asc') },
                            { value: 'desc', label: t('AutoNumModal.desc') },
                        ]}
                        onChange={({ currentTarget: { value } }) => setSort(value as 'asc' | 'desc')}
                    />
                </Group>

                <AutoNumPreview data={previewData} />

                <Group className={classes.footer}>
                    <Button disabled={isSubmitDisabled} onClick={handleSubmit}>
                        {t('Confirm')}
                    </Button>
                </Group>
            </Stack>
        </Modal>
    );
}

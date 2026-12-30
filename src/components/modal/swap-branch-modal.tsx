import { Button, Group, Modal, Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useRootDispatch, useRootSelector } from '../../redux';
import { swapBranch } from '../../redux/param/swap-branch';
import BranchPreview, { type BranchPreviewData } from './branch-preview';
import modalClasses from './common-modal.module.css';
import { stationPreviewLines } from './preview-node';

interface SwapBranchModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export default function SwapBranchModal(props: SwapBranchModalProps) {
    const { isOpen, onClose } = props;
    const { t } = useTranslation();
    const dispatch = useRootDispatch();

    const branches = useRootSelector(state => state.helper.branches);
    const selectedBranch = useRootSelector(state => state.app.selectedBranch);
    const stn_list = useRootSelector(state => state.param.stn_list);

    const branch = branches[selectedBranch] ?? [];
    const mainLine = branches[0] ?? [];
    const fromId = branch[0];
    const toId = branch[branch.length - 1];
    const branchInner = branch.slice(1, -1);
    const mainInner = mainLine.slice(mainLine.indexOf(fromId) + 1, mainLine.indexOf(toId));
    const isUpper = branch.length > 1 && stn_list[fromId]?.children.indexOf(branch[1]) === 0;

    const middleOf = (ids: string[]): BranchPreviewData['middle'] =>
        ids.length === 0
            ? { kind: 'adjacent' }
            : ids.length === 1
              ? { kind: 'single', lines: stationPreviewLines(t, stn_list, ids[0]) }
              : { kind: 'collapsed', count: ids.length };

    const branchMiddleOf = (ids: string[]): BranchPreviewData['branchMiddle'] =>
        ids.length === 0
            ? { kind: 'none' }
            : ids.length === 1
              ? { kind: 'single', lines: stationPreviewLines(t, stn_list, ids[0]) }
              : { kind: 'collapsed', count: ids.length };

    const previewOf = (mainIds: string[], branchIds: string[]): BranchPreviewData => ({
        mode: isUpper ? 'branch-upper' : 'branch-lower',
        fromLines: stationPreviewLines(t, stn_list, fromId),
        toLines: stationPreviewLines(t, stn_list, toId),
        middle: middleOf(mainIds),
        dashedBefore: mainLine.indexOf(fromId) > 0,
        dashedAfter: mainLine.indexOf(toId) < mainLine.length - 1,
        branchStartIsTerminus: fromId === 'linestart',
        branchEndIsTerminus: toId === 'lineend',
        branchMiddle: branchMiddleOf(branchIds),
    });

    const handleConfirm = () => {
        dispatch(swapBranch(selectedBranch));
        onClose();
    };

    return (
        <Modal opened={isOpen} onClose={onClose} title={t('BranchSidePanel.action.swap')}>
            <Stack>
                <div>
                    <Text size="sm" fw={600} mb={4}>
                        {t('BranchSidePanel.action.before')}
                    </Text>
                    <BranchPreview data={previewOf(mainInner, branchInner)} placeholder="" />
                </div>
                <div>
                    <Text size="sm" fw={600} mb={4}>
                        {t('BranchSidePanel.action.after')}
                    </Text>
                    <BranchPreview data={previewOf(branchInner, mainInner)} placeholder="" />
                </div>

                <Group className={modalClasses.footer}>
                    <Button variant="default" onClick={onClose}>
                        {t('Cancel')}
                    </Button>
                    <Button onClick={handleConfirm}>{t('Confirm')}</Button>
                </Group>
            </Stack>
        </Modal>
    );
}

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

// Section colours follow the station group, flipping rows after the swap.
const BRANCH_COLOUR = 'var(--mantine-primary-color-filled)';
const MAIN_COLOUR = 'var(--mantine-color-orange-6)';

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

    // First/last inner stations explicit, the rest collapsed in the middle.
    const middleOf = (ids: string[]): BranchPreviewData['middle'] =>
        ids.length <= 2
            ? ids.length === 1
                ? { kind: 'single', lines: stationPreviewLines(t, stn_list, ids[0]) }
                : { kind: 'adjacent' }
            : { kind: 'collapsed', count: ids.length - 2 };

    const branchMiddleOf = (ids: string[]): BranchPreviewData['branchMiddle'] =>
        ids.length <= 2
            ? ids.length === 1
                ? { kind: 'single', lines: stationPreviewLines(t, stn_list, ids[0]) }
                : { kind: 'none' }
            : { kind: 'collapsed', count: ids.length - 2 };

    const explicitEnds = (ids: string[]) =>
        ids.length >= 2
            ? {
                  start: stationPreviewLines(t, stn_list, ids[0]),
                  end: stationPreviewLines(t, stn_list, ids[ids.length - 1]),
              }
            : {};

    const previewOf = (
        mainIds: string[],
        mainColour: string,
        branchIds: string[],
        branchColour: string
    ): BranchPreviewData => {
        const mainEnds = explicitEnds(mainIds);
        const branchEnds = explicitEnds(branchIds);
        return {
            mode: isUpper ? 'branch-upper' : 'branch-lower',
            fromLines: stationPreviewLines(t, stn_list, fromId),
            toLines: stationPreviewLines(t, stn_list, toId),
            middle: middleOf(mainIds),
            dashedBefore: mainLine.indexOf(fromId) > 0,
            dashedAfter: mainLine.indexOf(toId) < mainLine.length - 1,
            branchStartIsTerminus: fromId === 'linestart',
            branchEndIsTerminus: toId === 'lineend',
            branchMiddle: branchMiddleOf(branchIds),
            mainColour,
            branchColour,
            detailed: true,
            mainStartLines: mainEnds.start,
            mainEndLines: mainEnds.end,
            branchStartLines: branchEnds.start,
            branchEndLines: branchEnds.end,
        };
    };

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
                    <BranchPreview
                        data={previewOf(mainInner, MAIN_COLOUR, branchInner, BRANCH_COLOUR)}
                        placeholder=""
                    />
                </div>
                <div>
                    <Text size="sm" fw={600} mb={4}>
                        {t('BranchSidePanel.action.after')}
                    </Text>
                    <BranchPreview
                        data={previewOf(branchInner, BRANCH_COLOUR, mainInner, MAIN_COLOUR)}
                        placeholder=""
                    />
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

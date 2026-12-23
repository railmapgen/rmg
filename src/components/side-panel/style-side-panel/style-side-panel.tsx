import { Divider, Stack } from '@mantine/core';
import { RmgStyle } from '../../../constants/constants';
import { useRootSelector } from '../../../redux';
import classes from '../side-panel.module.css';
import DesignSection from './design-section';
import GZMTRNoteSection from './gzmtr-note-section';
import LayoutSection from './layout-section';
import LoopSection from './loop-section';

export default function StyleSidePanel() {
    const { style } = useRootSelector(state => state.param);

    return (
        <Stack className={classes['tab-body']} gap="xs">
            <LayoutSection />

            <Divider />

            <DesignSection />

            {[RmgStyle.GZMTR, RmgStyle.SHMetro].includes(style) && (
                <>
                    <Divider />

                    <LoopSection />
                </>
            )}

            {style === RmgStyle.GZMTR && (
                <>
                    <Divider />

                    <GZMTRNoteSection />
                </>
            )}
        </Stack>
    );
}

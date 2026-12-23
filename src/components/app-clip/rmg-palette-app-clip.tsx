import { RMAppClip } from '@railmapgen/mantine-components';
import type { Theme } from '@railmapgen/rmg-palette-resources';
import rmgRuntime from '@railmapgen/rmg-runtime';
import { nanoid } from 'nanoid';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

const CHANNEL_PREFIX = 'rmg-palette-bridge--';

interface RmgPaletteAppClip {
    isOpen: boolean;
    onClose: () => void;
    defaultTheme?: Theme;
    onSelect: (theme: Theme) => void;
}

export default function RmgPaletteAppClip(props: RmgPaletteAppClip) {
    const { isOpen, onClose, defaultTheme, onSelect } = props;
    const { t } = useTranslation();

    const [appClipId] = useState(nanoid());
    const [isLoaded, setIsLoaded] = useState(false);

    const frameUrl =
        '/rmg-palette/#/picker?' +
        new URLSearchParams({
            parentComponent: rmgRuntime.getAppName(),
            parentId: appClipId,
        });

    const channelRef = useRef<BroadcastChannel>(null);

    useEffect(() => {
        const channel = new BroadcastChannel(CHANNEL_PREFIX + appClipId);
        channelRef.current = channel;

        channel.onmessage = ev => {
            const { event, data } = ev.data;
            console.log('[rmg] Received event from Palette app clip:', event);
            if (event === 'CLOSE') {
                onClose();
            } else if (event === 'SELECT') {
                onSelect(data);
            } else if (event === 'LOADED') {
                // force trigger default theme update again when app clip first opened
                setIsLoaded(true);
            }
        };

        return () => {
            channel.close();
        };
    }, []);

    useEffect(() => {
        if (defaultTheme) {
            channelRef.current?.postMessage({ event: 'OPEN', data: defaultTheme });
        }
    }, [isLoaded, defaultTheme?.toString()]);

    return (
        <RMAppClip size="md" opened={isOpen} onClose={onClose} styles={{ content: { height: 460 } }}>
            {/*<CloseButton onClick={onClose} />*/}
            <iframe title={`${t('Palette')} - ${t('Picker')}`} src={frameUrl} loading="eager" />
        </RMAppClip>
    );
}

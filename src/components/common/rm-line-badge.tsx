import { Badge } from '@mantine/core';
import type { ColourHex, MonoColour } from '@railmapgen/rmg-palette-resources';
import type { Name } from '../../constants/constants';

type RMLineBadgeProps = {
    name: Name | string;
    fg: MonoColour;
    bg: ColourHex;
    showShortName?: boolean;
};

export default function RMLineBadge({ name, fg, bg, showShortName }: RMLineBadgeProps) {
    const getShortName = (name: Name | string): string => {
        if (typeof name === 'object') {
            return name[0].match(/^\w+/)?.[0] || name[0];
        } else {
            return name.match(/^\w+/)?.[0] || name;
        }
    };

    const displayName = showShortName ? getShortName(name) : typeof name === 'object' ? name[0] : name;
    const isSingleDigit = /^\d$/.test(displayName);

    return (
        <Badge
            radius="sm"
            color={fg}
            bg={bg}
            px={4}
            style={isSingleDigit ? { minWidth: 'var(--badge-height)' } : undefined}
        >
            {displayName}
        </Badge>
    );
}

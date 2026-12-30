import type { ColourHex } from '@railmapgen/rmg-palette-resources';
import classes from './gzmtr-station-code.module.css';

interface GzmtrStationCodeProps {
    lineNumber: string;
    stationNumber: string;
    lineColour: ColourHex;
}

export default function GzmtrStationCode(props: GzmtrStationCodeProps) {
    const { lineNumber, stationNumber, lineColour } = props;

    return (
        <div className={classes.root} style={{ ['--gzmtr-station-code-border-color' as any]: lineColour }}>
            <span>{lineNumber}</span>
            <span>{stationNumber}</span>
        </div>
    );
}

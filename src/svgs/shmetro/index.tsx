import type { ReactNode } from 'react';
import type { CanvasType } from '../../constants/constants';
import DestinationSHMetro from './destination-shmetro';
import IndoorSHMetro from './indoor/indoor-shmetro';
import RailMapSHMetro from './railmap-shmetro';
import RunInSHMetro from './runin-shmetro';

const shmetroSvgs: Partial<Record<CanvasType, ReactNode>> = {
    destination: <DestinationSHMetro />,
    runin: <RunInSHMetro />,
    railmap: <RailMapSHMetro />,
    indoor: <IndoorSHMetro />,
};

export default shmetroSvgs;

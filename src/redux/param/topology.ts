import type { BranchStyle, StationDict, StationInfo } from '../../constants/constants';

/**
 * Pure topology surgery on the station DAG, shared by add / remove /
 * move station actions. Callers own validation and side effects
 * (checks, coline cleanup, analytics); these helpers only rewrite
 * adjacency and branch handles, returning a new station list.
 *
 * Branch handles: `branch.right` on a diverge station identifies the
 * first station of a branch, `branch.left` on a converge station the
 * last. Both helpers move handles to follow that first/last station.
 */

/**
 * Splice a chain of stations into the existing reciprocal edge
 * `from -> to`, in line order. Handles only move at the two ends of
 * the splice. Callers must verify the edge is reciprocal first.
 */
export const insertStationsBetween = (
    stationList: StationDict,
    from: string,
    to: string,
    stations: { id: string; info: StationInfo }[]
): StationDict => {
    const firstId = stations[0].id;
    const lastId = stations[stations.length - 1].id;

    return {
        ...stationList,
        [from]: {
            ...stationList[from],
            children: stationList[from].children.map(id => (id === to ? firstId : id)),
            branch: {
                left: stationList[from].branch?.left,
                right:
                    stationList[from].branch?.right?.[1] === to
                        ? (stationList[from].branch?.right?.with(1, firstId) as [BranchStyle, string])
                        : stationList[from].branch?.right,
            },
        },
        [to]: {
            ...stationList[to],
            parents: stationList[to].parents.map(id => (id === from ? lastId : id)),
            branch: {
                left:
                    stationList[to].branch?.left?.[1] === from
                        ? (stationList[to].branch?.left?.with(1, lastId) as [BranchStyle, string])
                        : stationList[to].branch?.left,
                right: stationList[to].branch?.right,
            },
        },
        ...Object.fromEntries(
            stations.map(({ id, info }, index) => [
                id,
                {
                    ...info,
                    parents: [index === 0 ? from : stations[index - 1].id],
                    children: [index === stations.length - 1 ? to : stations[index + 1].id],
                },
            ])
        ),
    };
};

/**
 * Detach a station from the DAG: neighbours are reconnected (or the
 * branch is dropped when it becomes empty), handles follow, and the
 * station itself is kept in the list with no parents/children.
 * Delete removes the entry afterwards; move re-inserts it elsewhere.
 *
 * Stations with branches on both sides (2 parents and 2 children)
 * cannot be detached; callers must reject them first.
 */
export const detachStation = (stationList: StationDict, stationId: string): StationDict => {
    const { parents, children } = stationList[stationId];
    const next: StationDict = JSON.parse(JSON.stringify(stationList));

    if (parents.length === 2 || children.length === 2) {
        /**
         * stn1 - stn2 - stn3
         *         ^   \
         *               stn4
         */
        parents.forEach(parId => {
            next[parId].children = next[parId].children.flatMap(c => (c === stationId ? children : c));
        });
        children.forEach(childId => {
            next[childId].parents = next[childId].parents.flatMap(p => (p === stationId ? parents : p));
        });
        if (parents.length === 1) {
            next[parents[0]].branch = { ...next[parents[0]].branch, right: next[stationId].branch?.right };
        }
        if (children.length === 1) {
            next[children[0]].branch = { ...next[children[0]].branch, left: next[stationId].branch?.left };
        }
    } else if (stationList[parents[0]].children.length === 2 && stationList[children[0]].parents.length === 2) {
        /**
         * Only station on one of two parallel paths: dropping it drops
         * that path and the other path becomes the only one.
         * stn1 -     stn2    - stn3
         *      \      ^      /
         *        stn4 - stn5
         */
        next[parents[0]] = {
            ...next[parents[0]],
            children: next[parents[0]].children.filter(id => id !== stationId),
            branch: { ...next[parents[0]].branch, right: undefined },
        };
        next[children[0]] = {
            ...next[children[0]],
            parents: next[children[0]].parents.filter(id => id !== stationId),
            branch: { ...next[children[0]].branch, left: undefined },
        };
    } else {
        parents.forEach(parId => {
            const idx = next[parId].children.indexOf(stationId);
            if (children.length) {
                next[parId].children[idx] = children[0];
            } else {
                next[parId].children.splice(idx, 1);
            }
            if (next[parId].branch?.right?.[1] === stationId) {
                next[parId].branch = {
                    ...next[parId].branch,
                    right: next[parId].branch?.right?.with(1, children[0]) as [BranchStyle, string],
                };
            }
        });
        children.forEach(childId => {
            const idx = next[childId].parents.indexOf(stationId);
            if (parents.length) {
                next[childId].parents[idx] = parents[0];
            } else {
                next[childId].parents.splice(idx, 1);
            }
            if (next[childId].branch?.left?.[1] === stationId) {
                next[childId].branch = {
                    ...next[childId].branch,
                    left: next[childId].branch?.left?.with(1, parents[0]) as [BranchStyle, string],
                };
            }
        });
    }

    next[stationId] = { ...next[stationId], parents: [], children: [] };
    return next;
};

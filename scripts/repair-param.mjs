#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const BRANCH_STYLES = new Set(['through', 'nonthrough']);

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const edgeKey = (from, to) => JSON.stringify([from, to]);

const repairAdjacencyArray = (value, stationId, field, changes) => {
    if (!Array.isArray(value)) {
        changes.push(`Replaced invalid ${field} list on "${stationId}" with an empty list.`);
        return [];
    }

    const seen = new Set();
    return value.filter(id => {
        if (typeof id !== 'string') {
            changes.push(`Removed a non-string entry from ${field} on "${stationId}".`);
            return false;
        }
        if (seen.has(id)) {
            changes.push(`Removed duplicate "${id}" from ${field} on "${stationId}".`);
            return false;
        }
        seen.add(id);
        return true;
    });
};

const reachableFrom = (start, adjacency) => {
    const visited = new Set();
    const stack = [start];
    while (stack.length) {
        const current = stack.pop();
        if (visited.has(current)) continue;
        visited.add(current);
        stack.push(...(adjacency.get(current) ?? []));
    }
    return visited;
};

const getTopologicalOrder = (stationIds, children, parents) => {
    const indegrees = new Map(stationIds.map(id => [id, parents.get(id).length]));
    const ready = stationIds.filter(id => indegrees.get(id) === 0);
    const order = [];

    while (ready.length) {
        const current = ready.shift();
        order.push(current);
        for (const child of children.get(current)) {
            indegrees.set(child, indegrees.get(child) - 1);
            if (indegrees.get(child) === 0) ready.push(child);
        }
    }
    return order.length === stationIds.length ? order : undefined;
};

const routeLimitViolation = (stationIds, children, parents) => {
    const order = getTopologicalOrder(stationIds, children, parents);
    if (!order) return 'would create a cycle';

    for (const source of stationIds) {
        const pathCounts = new Map(stationIds.map(id => [id, 0]));
        pathCounts.set(source, 1);
        for (const current of order) {
            const count = pathCounts.get(current);
            if (count === 0) continue;
            for (const child of children.get(current)) {
                const nextCount = Math.min(3, pathCounts.get(child) + count);
                pathCounts.set(child, nextCount);
                if (nextCount > 2) {
                    return `would create more than two routes from "${source}" to "${child}"`;
                }
            }
        }
    }
    return undefined;
};

const addEdge = (from, to, children, parents) => {
    if (to === 'linestart' || from === 'lineend') {
        return 'violates the line endpoint rules';
    }
    if (children.get(from).length >= 2 || parents.get(to).length >= 2) {
        return 'would exceed the two-parent or two-child limit';
    }
    if (reachableFrom(to, children).has(from)) {
        return 'would create a cycle';
    }

    children.get(from).push(to);
    parents.get(to).push(from);
    const violation = routeLimitViolation([...children.keys()], children, parents);
    if (violation) {
        children.get(from).pop();
        parents.get(to).pop();
        return violation;
    }
    return undefined;
};

const removeEdge = (from, to, children, parents) => {
    children.set(from, children.get(from).filter(child => child !== to));
    parents.set(to, parents.get(to).filter(parent => parent !== from));
};

const getCompleteRouteStations = (children, parents) => {
    const fromStart = reachableFrom('linestart', children);
    if (!fromStart.has('lineend')) return undefined;
    const toEnd = reachableFrom('lineend', parents);
    return new Set([...fromStart].filter(id => toEnd.has(id)));
};

const repairBranchInfo = (stationId, station, parents, children, changes) => {
    let branch = station.branch;
    if (branch !== undefined && !isRecord(branch)) {
        changes.push(`Removed invalid branch information from "${stationId}".`);
        branch = undefined;
    } else if (branch !== undefined) {
        branch = { ...branch };
    }

    const repairSide = (side, adjacentStations) => {
        const current = branch?.[side];
        if (adjacentStations.length === 2) {
            if (
                !Array.isArray(current) ||
                !BRANCH_STYLES.has(current[0]) ||
                !adjacentStations.includes(current[1])
            ) {
                branch ??= {};
                const style = Array.isArray(current) && BRANCH_STYLES.has(current[0]) ? current[0] : 'through';
                const target =
                    Array.isArray(current) && adjacentStations.includes(current[1])
                        ? current[1]
                        : adjacentStations[1];
                branch[side] = [style, target];
                changes.push(`Rebuilt ${side}-branch information on "${stationId}".`);
            }
        } else if (branch && Object.hasOwn(branch, side)) {
            delete branch[side];
            changes.push(`Removed obsolete ${side}-branch information from "${stationId}".`);
        }
    };

    repairSide('right', children);
    repairSide('left', parents);

    if (branch && Object.keys(branch).length > 0) {
        station.branch = branch;
    } else {
        delete station.branch;
    }
};

/**
 * Repairs station topology conservatively. Edges declared by both endpoints
 * are preferred; one-sided edges are restored only when all graph constraints
 * remain satisfied. Stations not on a complete line route are removed.
 */
export const repairParam = input => {
    if (!isRecord(input) || !isRecord(input.stn_list)) {
        throw new Error('Input must be an RMG param object with a stn_list dictionary.');
    }

    const param = JSON.parse(JSON.stringify(input));
    const rawStations = param.stn_list;
    const stationIds = Object.keys(rawStations);
    const stationIdSet = new Set(stationIds);
    if (!stationIdSet.has('linestart') || !stationIdSet.has('lineend')) {
        throw new Error('Cannot repair topology without both "linestart" and "lineend" stations.');
    }

    const changes = [];
    const stations = new Map();
    const declaredParents = new Map();
    const declaredChildren = new Map();

    for (const stationId of stationIds) {
        const station = rawStations[stationId];
        if (!isRecord(station)) {
            throw new Error(`Station "${stationId}" must be an object.`);
        }
        stations.set(stationId, station);
        declaredParents.set(
            stationId,
            repairAdjacencyArray(station.parents, stationId, 'parents', changes)
        );
        declaredChildren.set(
            stationId,
            repairAdjacencyArray(station.children, stationId, 'children', changes)
        );
    }

    const candidates = new Map();
    let sequence = 0;
    const addClaim = (from, to, claim) => {
        if (!stationIdSet.has(from) || !stationIdSet.has(to)) {
            changes.push(`Ignored dangling edge "${from}" -> "${to}" to a missing station.`);
            return;
        }
        const key = edgeKey(from, to);
        let candidate = candidates.get(key);
        if (!candidate) {
            candidate = { from, to, order: sequence++, childClaim: false, parentClaim: false };
            candidates.set(key, candidate);
        }
        candidate[claim] = true;
    };

    for (const stationId of stationIds) {
        for (const child of declaredChildren.get(stationId)) {
            addClaim(stationId, child, 'childClaim');
        }
        for (const parent of declaredParents.get(stationId)) {
            addClaim(parent, stationId, 'parentClaim');
        }
    }

    const orderedCandidates = [...candidates.values()].sort(
        (left, right) =>
            Number(right.childClaim && right.parentClaim) -
                Number(left.childClaim && left.parentClaim) ||
            left.order - right.order
    );
    const children = new Map(stationIds.map(id => [id, []]));
    const parents = new Map(stationIds.map(id => [id, []]));
    const rejectedEdges = [];

    for (const candidate of orderedCandidates) {
        const reason = addEdge(candidate.from, candidate.to, children, parents);
        if (reason) {
            rejectedEdges.push({ ...candidate, reason });
        }
    }

    for (const rejected of rejectedEdges) {
        changes.push(`Dropped edge "${rejected.from}" -> "${rejected.to}": ${rejected.reason}.`);
    }

    let retained = getCompleteRouteStations(children, parents);
    if (!retained) {
        throw new Error('Could not repair a valid route from "linestart" to "lineend"; no output was written.');
    }

    const isUnnamed = stationId => {
        const names = stations.get(stationId).localisedName;
        return (
            isRecord(names) &&
            Object.values(names).some(
                name => typeof name === 'string' && /^Un(?:named|amed)\b/i.test(name.trim())
            )
        );
    };
    const reconnectionCandidates = stationIds
        .filter(
            stationId =>
                !retained.has(stationId) &&
                declaredParents.get(stationId).length === 1 &&
                declaredChildren.get(stationId).length === 1
        )
        .sort((left, right) => Number(isUnnamed(right)) - Number(isUnnamed(left)));

    for (const stationId of reconnectionCandidates) {
        retained = getCompleteRouteStations(children, parents);
        if (retained.has(stationId)) continue;

        const [claimedParent] = declaredParents.get(stationId);
        const [claimedChild] = declaredChildren.get(stationId);
        if (
            !stationIdSet.has(claimedParent) ||
            !stationIdSet.has(claimedChild) ||
            !retained.has(claimedParent) ||
            !retained.has(claimedChild)
        ) {
            continue;
        }

        const previousParents = [...parents.get(stationId)];
        const previousChildren = [...children.get(stationId)];
        previousParents.forEach(parent => removeEdge(parent, stationId, children, parents));
        previousChildren.forEach(child => removeEdge(stationId, child, children, parents));

        const orientations = [
            [claimedParent, claimedChild],
            [claimedChild, claimedParent],
        ];
        let reconnected = false;
        for (let index = 0; index < orientations.length; index++) {
            const [from, to] = orientations[index];
            const addedEdges = [];
            const firstFailure = addEdge(from, stationId, children, parents);
            if (!firstFailure) {
                addedEdges.push([from, stationId]);
                const secondFailure = addEdge(stationId, to, children, parents);
                if (!secondFailure) {
                    addedEdges.push([stationId, to]);
                    const nextRetained = getCompleteRouteStations(children, parents);
                    if (nextRetained?.has(stationId)) {
                        changes.push(
                            index === 0
                                ? `Reconnected station "${stationId}" using its claimed parent and child.`
                                : `Reconnected station "${stationId}" by reversing its claimed parent and child.`
                        );
                        reconnected = true;
                        break;
                    }
                }
            }
            addedEdges.forEach(([edgeFrom, edgeTo]) =>
                removeEdge(edgeFrom, edgeTo, children, parents)
            );
        }

        if (!reconnected) {
            previousParents.forEach(parent => {
                children.get(parent).push(stationId);
                parents.get(stationId).push(parent);
            });
            previousChildren.forEach(child => {
                children.get(stationId).push(child);
                parents.get(child).push(stationId);
            });
        }
    }

    retained = getCompleteRouteStations(children, parents);
    if (!retained) {
        throw new Error('Could not repair a valid route from "linestart" to "lineend"; no output was written.');
    }
    retained.add('linestart');
    retained.add('lineend');

    for (const stationId of stationIds) {
        if (!retained.has(stationId)) {
            changes.push(`Removed station "${stationId}" because it is not on a route from linestart to lineend.`);
        }
    }

    const repairedStations = Object.create(null);
    for (const stationId of stationIds) {
        if (!retained.has(stationId)) continue;
        const station = stations.get(stationId);
        const acceptedChildren = new Set(children.get(stationId).filter(id => retained.has(id)));
        const acceptedParents = new Set(parents.get(stationId).filter(id => retained.has(id)));
        const orderedChildren = [
            ...declaredChildren.get(stationId).filter(id => acceptedChildren.has(id)),
            ...[...acceptedChildren].filter(id => !declaredChildren.get(stationId).includes(id)),
        ];
        const orderedParents = [
            ...declaredParents.get(stationId).filter(id => acceptedParents.has(id)),
            ...[...acceptedParents].filter(id => !declaredParents.get(stationId).includes(id)),
        ];

        station.children = orderedChildren;
        station.parents = orderedParents;
        repairBranchInfo(stationId, station, orderedParents, orderedChildren, changes);
        repairedStations[stationId] = station;
    }

    param.stn_list = repairedStations;
    if (!retained.has(param.current_stn_idx)) {
        param.current_stn_idx = 'linestart';
        changes.push('Reset current_stn_idx to "linestart" because its station was removed or missing.');
    }
    if (
        isRecord(param.loop_info) &&
        typeof param.loop_info.midpoint_station === 'string' &&
        !retained.has(param.loop_info.midpoint_station)
    ) {
        delete param.loop_info.midpoint_station;
        changes.push('Removed loop midpoint because its station was removed or missing.');
    }

    return { param, changes };
};

const runCli = () => {
    const [inputArg, outputArg] = process.argv.slice(2);
    if (!inputArg || inputArg === '--help' || inputArg === '-h') {
        console.log('Usage: node scripts/repair-param.mjs <input.json> [output.json]');
        console.log('Repairs stn_list topology; writes a copy and never overwrites the input.');
        return;
    }

    const inputPath = resolve(inputArg);
    const inputExtension = extname(inputPath) || '.json';
    const defaultOutput = join(
        dirname(inputPath),
        `${basename(inputPath, extname(inputPath))}.repaired${inputExtension}`
    );
    const outputPath = resolve(outputArg ?? defaultOutput);
    if (inputPath === outputPath) {
        throw new Error('Input and output paths must be different.');
    }

    const input = JSON.parse(readFileSync(inputPath, 'utf8'));
    const { param, changes } = repairParam(input);
    writeFileSync(outputPath, `${JSON.stringify(param, null, 2)}\n`, { flag: 'wx' });

    console.log(`Repaired param written to ${outputPath}`);
    console.log(changes.length ? `Applied ${changes.length} change(s):` : 'No topology changes were needed.');
    changes.forEach(change => console.log(`- ${change}`));
};

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    try {
        runCli();
    } catch (error) {
        console.error(`repair-param: ${error instanceof Error ? error.message : String(error)}`);
        process.exitCode = 1;
    }
}

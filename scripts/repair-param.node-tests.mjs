import assert from 'node:assert/strict';
import test from 'node:test';
import { repairParam } from './repair-param.mjs';

const station = (parents, children, extra = {}) => ({
    parents,
    children,
    ...extra,
});

const countPaths = (stationList, source, destination) => {
    const order = [];
    const indegrees = new Map(Object.keys(stationList).map(id => [id, stationList[id].parents.length]));
    const ready = [...indegrees].filter(([, degree]) => degree === 0).map(([id]) => id);
    while (ready.length) {
        const current = ready.shift();
        order.push(current);
        for (const child of stationList[current].children) {
            indegrees.set(child, indegrees.get(child) - 1);
            if (indegrees.get(child) === 0) ready.push(child);
        }
    }
    assert.equal(order.length, Object.keys(stationList).length, 'graph must be acyclic');

    const paths = new Map(Object.keys(stationList).map(id => [id, 0]));
    paths.set(source, 1);
    for (const current of order) {
        for (const child of stationList[current].children) {
            paths.set(child, paths.get(child) + paths.get(current));
        }
    }
    return paths.get(destination);
};

const assertValidTopology = stationList => {
    assert.deepEqual(stationList.linestart.parents, []);
    assert.deepEqual(stationList.lineend.children, []);
    for (const [stationId, info] of Object.entries(stationList)) {
        assert.ok(info.parents.length <= 2, `${stationId} has too many parents`);
        assert.ok(info.children.length <= 2, `${stationId} has too many children`);
        for (const parent of info.parents) {
            assert.ok(stationList[parent]?.children.includes(stationId), `missing reciprocal child edge ${parent}`);
        }
        for (const child of info.children) {
            assert.ok(stationList[child]?.parents.includes(stationId), `missing reciprocal parent edge ${child}`);
        }
        if (info.children.length === 2) {
            assert.ok(info.branch?.right && info.children.includes(info.branch.right[1]));
        }
        if (info.parents.length === 2) {
            assert.ok(info.branch?.left && info.parents.includes(info.branch.left[1]));
        }
    }
    for (const source of Object.keys(stationList)) {
        for (const destination of Object.keys(stationList)) {
            assert.ok(
                countPaths(stationList, source, destination) <= 2,
                `more than two routes from ${source} to ${destination}`
            );
        }
    }
};

test('reconnects an unnamed station in the reverse direction when its claims form a cycle', () => {
    const input = {
        current_stn_idx: 'linestart',
        stn_list: {
            linestart: station([], ['PUyeLQ']),
            PUyeLQ: station(['linestart'], ['OM4qYg']),
            OM4qYg: station(['PUyeLQ'], ['UVYO2T']),
            UVYO2T: station(['OM4qYg'], ['lineend']),
            lineend: station(['UVYO2T'], []),
            T9MhvE: station(['UVYO2T'], ['PUyeLQ'], {
                localisedName: { en: 'Unnamed T9MhvE' },
            }),
        },
    };

    const { param, changes } = repairParam(input);

    assert.ok(Object.hasOwn(param.stn_list, 'T9MhvE'));
    assert.deepEqual(param.stn_list.T9MhvE.parents, ['PUyeLQ']);
    assert.deepEqual(param.stn_list.T9MhvE.children, ['UVYO2T']);
    assert.ok(changes.some(change => change.includes('by reversing its claimed parent and child')));
    assertValidTopology(param.stn_list);
    assert.deepEqual(input.stn_list.T9MhvE.parents, ['UVYO2T']);
    assert.deepEqual(input.stn_list.T9MhvE.children, ['PUyeLQ']);
});

test('restores a reciprocal edge when the graph remains valid', () => {
    const input = {
        current_stn_idx: 'linestart',
        stn_list: {
            linestart: station([], ['middle']),
            middle: station(['linestart'], ['lineend']),
            lineend: station([], []),
        },
    };

    const { param } = repairParam(input);

    assert.deepEqual(param.stn_list.lineend.parents, ['middle']);
    assertValidTopology(param.stn_list);
});

test('drops an edge that would create more than two routes between stations', () => {
    const input = {
        current_stn_idx: 'linestart',
        stn_list: {
            linestart: station([], ['A', 'B']),
            A: station(['linestart'], ['C', 'D']),
            B: station(['linestart'], ['C', 'D']),
            C: station(['A', 'B'], ['lineend']),
            D: station(['A', 'B'], ['lineend']),
            lineend: station(['C', 'D'], []),
        },
    };

    const { param, changes } = repairParam(input);

    assert.ok(changes.some(change => change.includes('more than two routes')));
    assert.ok(countPaths(param.stn_list, 'linestart', 'lineend') <= 2);
    assertValidTopology(param.stn_list);
});

test('rejects an unrecoverable graph without writing an output file', () => {
    const input = {
        stn_list: {
            linestart: station([], []),
            lineend: station([], []),
        },
    };

    assert.throws(() => repairParam(input), /no output was written/);
});

test('removes a station with no safe connection to the existing graph', () => {
    const input = {
        current_stn_idx: 'orphan',
        loop_info: { midpoint_station: 'orphan' },
        stn_list: {
            linestart: station([], ['lineend']),
            lineend: station(['linestart'], []),
            orphan: station([], []),
        },
    };

    const { param, changes } = repairParam(input);

    assert.ok(!Object.hasOwn(param.stn_list, 'orphan'));
    assert.equal(param.current_stn_idx, 'linestart');
    assert.equal(param.loop_info.midpoint_station, undefined);
    assert.ok(changes.some(change => change.includes('Removed station "orphan"')));
    assertValidTopology(param.stn_list);
});

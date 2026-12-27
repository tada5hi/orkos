/*
 * Copyright (c) 2025-2026.
 *  Author Peter Placzek (tada5hi)
 *  For the full copyright and license information,
 *  view the LICENSE file that was distributed with this source code.
 */

type SemverTuple = [number, number, number];

type Semver = {
    core: SemverTuple;
    prerelease: string[];
};

// major.minor.patch[-prerelease][+build]
const SEMVER_REGEX = /^(\d+)\.(\d+)\.(\d+)(?:-([\da-z-]+(?:\.[\da-z-]+)*))?(?:\+[\da-z-]+(?:\.[\da-z-]+)*)?$/i;

function parse(version: string): Semver | undefined {
    const match = version.match(SEMVER_REGEX);

    if (!match) {
        return undefined;
    }

    return {
        core: [Number(match[1]), Number(match[2]), Number(match[3])],
        prerelease: match[4]?.split('.') ?? [],
    };
}

function compareIdentifier(a: string, b: string): number {
    const aNumeric = /^\d+$/.test(a);
    const bNumeric = /^\d+$/.test(b);

    if (aNumeric && bNumeric) {
        return Number(a) - Number(b);
    }

    // numeric identifiers have lower precedence than alphanumeric ones
    if (aNumeric !== bNumeric) {
        return aNumeric ? -1 : 1;
    }

    if (a === b) {
        return 0;
    }

    return a < b ? -1 : 1;
}

/**
 * Compare by SemVer 2.0.0 precedence (https://semver.org/#spec-item-11).
 */
function compare(a: Semver, b: Semver): number {
    for (let i = 0; i < 3; i++) {
        const result = a.core[i]! - b.core[i]!;

        if (result !== 0) {
            return result;
        }
    }

    // a pre-release precedes its release
    if (a.prerelease.length === 0 || b.prerelease.length === 0) {
        return b.prerelease.length - a.prerelease.length;
    }

    const shared = Math.min(a.prerelease.length, b.prerelease.length);

    for (let i = 0; i < shared; i++) {
        const result = compareIdentifier(a.prerelease[i]!, b.prerelease[i]!);

        if (result !== 0) {
            return result;
        }
    }

    return a.prerelease.length - b.prerelease.length;
}

function satisfiesComparator(version: Semver, comparator: string): boolean {
    const [, operator, target] = comparator.match(/^(>=|<=|[<>^~]?)(.*)$/)!;
    const range = parse(target!);

    if (!range) {
        return false;
    }

    const order = compare(version, range);
    const v = version.core;
    const r = range.core;

    switch (operator) {
        case '>=': {
            return order >= 0;
        }
        case '>': {
            return order > 0;
        }
        case '<=': {
            return order <= 0;
        }
        case '<': {
            return order < 0;
        }
        case '~': {
            // ~1.2.3 := >=1.2.3 <1.3.0
            return order >= 0 && v[0] === r[0] && v[1] === r[1];
        }
        case '^': {
            // ^1.2.3 := >=1.2.3 <2.0.0
            // ^0.2.3 := >=0.2.3 <0.3.0
            // ^0.0.3 := >=0.0.3 <0.0.4
            if (order < 0 || v[0] !== r[0]) {
                return false;
            }

            if (r[0] !== 0) {
                return true;
            }

            return v[1] === r[1] && (r[1] !== 0 || v[2] === r[2]);
        }
        default: {
            return order === 0;
        }
    }
}

/**
 * Check whether a semver version string satisfies a range constraint.
 * Supported range prefixes: `>=`, `>`, `<=`, `<`, `~`, `^`, or exact match.
 * Comparators separated by whitespace must all match. Any other range syntax
 * (`||`, hyphen or x-ranges) is never satisfied.
 *
 * Pre-releases are ordered by SemVer precedence only, so `2.0.0-beta.1`
 * satisfies `<2.0.0` but not `>=2.0.0`.
 *
 * @param version - The version string to check (e.g. `2.1.0`).
 * @param range - The semver range constraint (e.g. `>=2.0.0 <3.0.0`).
 * @returns `true` if the version satisfies the range.
 */
export function satisfies(version: string, range: string): boolean {
    const parsed = parse(version);

    if (!parsed) {
        return false;
    }

    return range
        .trim()
        .replaceAll(/(>=|<=|[<>^~])\s+/g, '$1')
        .split(/\s+/)
        .every((comparator) => satisfiesComparator(parsed, comparator));
}

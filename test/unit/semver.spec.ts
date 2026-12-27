import { describe, expect, it } from 'vitest';
import { satisfies } from '../../src/semver.ts';

describe('satisfies', () => {
    describe('exact match', () => {
        it('should match exact version', () => {
            expect(satisfies('1.2.3', '1.2.3')).toBe(true);
        });

        it('should not match different version', () => {
            expect(satisfies('1.2.4', '1.2.3')).toBe(false);
        });
    });

    describe('>= operator', () => {
        it('should match equal version', () => {
            expect(satisfies('2.0.0', '>=2.0.0')).toBe(true);
        });

        it('should match greater version', () => {
            expect(satisfies('2.1.0', '>=2.0.0')).toBe(true);
        });

        it('should not match lower version', () => {
            expect(satisfies('1.9.9', '>=2.0.0')).toBe(false);
        });
    });

    describe('> operator', () => {
        it('should match greater version', () => {
            expect(satisfies('2.0.1', '>2.0.0')).toBe(true);
        });

        it('should not match equal version', () => {
            expect(satisfies('2.0.0', '>2.0.0')).toBe(false);
        });
    });

    describe('<= operator', () => {
        it('should match equal version', () => {
            expect(satisfies('2.0.0', '<=2.0.0')).toBe(true);
        });

        it('should match lower version', () => {
            expect(satisfies('1.9.0', '<=2.0.0')).toBe(true);
        });

        it('should not match greater version', () => {
            expect(satisfies('2.0.1', '<=2.0.0')).toBe(false);
        });
    });

    describe('< operator', () => {
        it('should match lower version', () => {
            expect(satisfies('1.9.9', '<2.0.0')).toBe(true);
        });

        it('should not match equal version', () => {
            expect(satisfies('2.0.0', '<2.0.0')).toBe(false);
        });
    });

    describe('~ operator (patch-level)', () => {
        it('should match same minor with higher patch', () => {
            expect(satisfies('1.2.5', '~1.2.3')).toBe(true);
        });

        it('should match exact version', () => {
            expect(satisfies('1.2.3', '~1.2.3')).toBe(true);
        });

        it('should not match lower patch', () => {
            expect(satisfies('1.2.2', '~1.2.3')).toBe(false);
        });

        it('should not match different minor', () => {
            expect(satisfies('1.3.0', '~1.2.3')).toBe(false);
        });

        it('should not match different major', () => {
            expect(satisfies('2.2.3', '~1.2.3')).toBe(false);
        });
    });

    describe('^ operator (compatible)', () => {
        it('should match same major with higher minor', () => {
            expect(satisfies('1.3.0', '^1.2.3')).toBe(true);
        });

        it('should match exact version', () => {
            expect(satisfies('1.2.3', '^1.2.3')).toBe(true);
        });

        it('should not match different major', () => {
            expect(satisfies('2.0.0', '^1.2.3')).toBe(false);
        });

        it('should not match lower version', () => {
            expect(satisfies('1.2.2', '^1.2.3')).toBe(false);
        });

        describe('0.x special cases', () => {
            it('^0.2.3 should match 0.2.5', () => {
                expect(satisfies('0.2.5', '^0.2.3')).toBe(true);
            });

            it('^0.2.3 should not match 0.3.0', () => {
                expect(satisfies('0.3.0', '^0.2.3')).toBe(false);
            });

            it('^0.0.3 should match 0.0.3', () => {
                expect(satisfies('0.0.3', '^0.0.3')).toBe(true);
            });

            it('^0.0.3 should not match 0.0.4', () => {
                expect(satisfies('0.0.4', '^0.0.3')).toBe(false);
            });
        });
    });

    describe('pre-release precedence', () => {
        it.each([
            ['2.0.0-beta.1', '>=2.0.0', false],
            ['2.0.0-beta.1', '^2.0.0', false],
            ['2.0.0-beta.1', '~2.0.0', false],
            ['1.0.0-rc.1', '1.0.0', false],
            ['1.0.0', '1.0.0-rc.1', false],
            ['1.0.0-rc.1', '1.0.0-rc.1', true],
            ['2.0.0', '>2.0.0-beta.1', true],
            ['2.0.0', '^2.0.0-beta.1', true],
            ['2.0.0-beta.1', '<2.0.0', true],
            ['2.0.0-beta.1', '^1.0.0', false],
        ])('%s against %s should be %s', (version, range, expected) => {
            expect(satisfies(version, range)).toBe(expected);
        });

        // https://semver.org/#spec-item-11
        const ascending = [
            '1.0.0-alpha',
            '1.0.0-alpha.1',
            '1.0.0-alpha.beta',
            '1.0.0-beta',
            '1.0.0-beta.2',
            '1.0.0-beta.11',
            '1.0.0-rc.1',
            '1.0.0',
        ];

        it.each(ascending.slice(1).map((higher, i) => [ascending[i], higher]))('%s should be lower than %s', (lower, higher) => {
            expect(satisfies(lower, `<${higher}`)).toBe(true);
            expect(satisfies(higher, `>${lower}`)).toBe(true);
            expect(satisfies(lower, `>=${higher}`)).toBe(false);
        });
    });

    it('should ignore build metadata', () => {
        expect(satisfies('1.0.0+build.5', '1.0.0')).toBe(true);
    });

    describe('multiple comparators', () => {
        it.each([
            ['1.5.0', '>=1.0.0 <2.0.0', true],
            ['3.0.0', '>=1.0.0 <2.0.0', false],
            ['0.9.0', '>=1.0.0 <2.0.0', false],
            ['1.5.0', '>= 1.0.0  < 2.0.0', true],
        ])('%s against %s should be %s', (version, range, expected) => {
            expect(satisfies(version, range)).toBe(expected);
        });
    });

    it('should accept whitespace around the operator', () => {
        expect(satisfies('1.5.0', '>= 1.0.0')).toBe(true);
        expect(satisfies('1.5.0', ' ^ 1.0.0 ')).toBe(true);
    });

    describe('unsupported ranges', () => {
        it.each(['1.0.0 || 2.0.0', '1.0.0 - 2.0.0', '1.x', '1.0.0foo', '>='])('should reject %s', (range) => {
            expect(satisfies('1.0.0', range)).toBe(false);
        });
    });

    describe('invalid input', () => {
        it('should return false for invalid version', () => {
            expect(satisfies('not-a-version', '>=1.0.0')).toBe(false);
        });

        it('should return false for invalid range', () => {
            expect(satisfies('1.0.0', '>=not-valid')).toBe(false);
        });
    });
});

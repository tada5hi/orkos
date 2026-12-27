import { describe, expect, it } from 'vitest';
import { Application, ApplicationError, ApplicationErrorCode } from '../../src';
import type { IModule } from '../../src';

function createModule(
    name: string,
    opts: {
        version?: string;
        dependencies?: IModule['dependencies'];
        order?: string[];
    } = {},
): IModule {
    return {
        name,
        version: opts.version,
        dependencies: opts.dependencies,
        async setup() {
            opts.order?.push(name);
        },
    };
}

describe('Module Versioning', () => {
    describe('version field', () => {
        it('should accept modules with version', async () => {
            const order: string[] = [];
            const app = new Application({
                modules: [
                    createModule('a', { version: '1.0.0', order }),
                ],
            });

            await app.setup();
            expect(order).toEqual(['a']);
        });

        it('should accept modules without version', async () => {
            const order: string[] = [];
            const app = new Application({
                modules: [
                    createModule('a', { order }),
                ],
            });

            await app.setup();
            expect(order).toEqual(['a']);
        });
    });

    describe('ModuleDependency objects', () => {
        it('should support mixed string and object dependencies', async () => {
            const order: string[] = [];
            const app = new Application({
                modules: [
                    createModule('a', { version: '2.0.0', order }),
                    createModule('b', { version: '1.0.0', order }),
                    createModule('c', {
                        order,
                        dependencies: [
                            'b',
                            { name: 'a', version: '>=2.0.0' },
                        ],
                    }),
                ],
            });

            await app.setup();
            expect(order).toEqual(['a', 'b', 'c']);
        });

        it('should resolve dependency order with object dependencies', async () => {
            const order: string[] = [];
            const app = new Application({
                modules: [
                    createModule('b', {
                        order,
                        dependencies: [{ name: 'a' }],
                    }),
                    createModule('a', { order }),
                ],
            });

            await app.setup();
            expect(order).toEqual(['a', 'b']);
        });
    });

    describe('version constraints', () => {
        it('should pass when version satisfies >= constraint', async () => {
            const order: string[] = [];
            const app = new Application({
                modules: [
                    createModule('db', { version: '2.1.0', order }),
                    createModule('auth', {
                        order,
                        dependencies: [{ name: 'db', version: '>=2.0.0' }],
                    }),
                ],
            });

            await app.setup();
            expect(order).toEqual(['db', 'auth']);
        });

        it('should throw when version does not satisfy >= constraint', async () => {
            const app = new Application({
                modules: [
                    createModule('db', { version: '1.5.0' }),
                    createModule('auth', { dependencies: [{ name: 'db', version: '>=2.0.0' }] }),
                ],
            });

            expect.assertions(6);

            try {
                await app.setup();
            } catch (error) {
                expect(error).toBeInstanceOf(ApplicationError);
                expect((error as ApplicationError).code).toBe(ApplicationErrorCode.VERSION_MISMATCH);
                expect((error as Error).message).toMatch(/auth/);
                expect((error as Error).message).toMatch(/db/);
                expect((error as Error).message).toMatch(/>=2.0.0/);
                expect((error as Error).message).toMatch(/1.5.0/);
            }
        });

        it('should pass when version satisfies ^ constraint', async () => {
            const app = new Application({
                modules: [
                    createModule('db', { version: '2.3.0' }),
                    createModule('auth', { dependencies: [{ name: 'db', version: '^2.1.0' }] }),
                ],
            });

            await app.setup();
        });

        it('should throw when version exceeds ^ constraint major', async () => {
            expect.assertions(2);

            const app = new Application({
                modules: [
                    createModule('db', { version: '3.0.0' }),
                    createModule('auth', { dependencies: [{ name: 'db', version: '^2.1.0' }] }),
                ],
            });

            try {
                await app.setup();
            } catch (error) {
                expect(error).toBeInstanceOf(ApplicationError);
                expect((error as ApplicationError).code).toBe(ApplicationErrorCode.VERSION_MISMATCH);
            }
        });

        it('should pass when version satisfies ~ constraint', async () => {
            const app = new Application({
                modules: [
                    createModule('db', { version: '2.1.5' }),
                    createModule('auth', { dependencies: [{ name: 'db', version: '~2.1.0' }] }),
                ],
            });

            await app.setup();
        });

        it('should throw when version exceeds ~ constraint minor', async () => {
            expect.assertions(2);

            const app = new Application({
                modules: [
                    createModule('db', { version: '2.2.0' }),
                    createModule('auth', { dependencies: [{ name: 'db', version: '~2.1.0' }] }),
                ],
            });

            try {
                await app.setup();
            } catch (error) {
                expect(error).toBeInstanceOf(ApplicationError);
                expect((error as ApplicationError).code).toBe(ApplicationErrorCode.VERSION_MISMATCH);
            }
        });

        it('should pass when version matches exact constraint', async () => {
            const app = new Application({
                modules: [
                    createModule('db', { version: '2.0.0' }),
                    createModule('auth', { dependencies: [{ name: 'db', version: '2.0.0' }] }),
                ],
            });

            await app.setup();
        });

        it('should throw when version does not match exact constraint', async () => {
            expect.assertions(2);

            const app = new Application({
                modules: [
                    createModule('db', { version: '2.0.1' }),
                    createModule('auth', { dependencies: [{ name: 'db', version: '2.0.0' }] }),
                ],
            });

            try {
                await app.setup();
            } catch (error) {
                expect(error).toBeInstanceOf(ApplicationError);
                expect((error as ApplicationError).code).toBe(ApplicationErrorCode.VERSION_MISMATCH);
            }
        });

        it('should throw when dependency has version constraint but target has no version', async () => {
            const app = new Application({
                modules: [
                    createModule('db'),
                    createModule('auth', { dependencies: [{ name: 'db', version: '>=1.0.0' }] }),
                ],
            });

            expect.assertions(3);

            try {
                await app.setup();
            } catch (error) {
                expect(error).toBeInstanceOf(ApplicationError);
                expect((error as ApplicationError).code).toBe(ApplicationErrorCode.VERSION_MISMATCH);
                expect((error as Error).message).toMatch(/does not declare a version/);
            }
        });
    });

    describe('range syntax', () => {
        async function check(version: string, range: string) {
            const app = new Application({
                modules: [
                    createModule('db', { version }),
                    createModule('auth', { dependencies: [{ name: 'db', version: range }] }),
                ],
            });

            await app.setup();
        }

        it.each([
            ['1.5.0', '>=1.0.0 <2.0.0'],
            ['1.5.0', '>= 1.0.0'],
            ['1.5.0', '1.x || 3.x'],
            ['2.0.0-beta.1', '>=1.0.0'],
            ['2.0.0-beta.1', '2.0.0-beta.1'],
        ])('should accept %s for %s', async (version, range) => {
            await expect(check(version, range)).resolves.toBeUndefined();
        });

        it.each([
            ['3.0.0', '>=1.0.0 <2.0.0'],
            ['2.0.0-beta.1', '>=2.0.0'],
            ['2.0.0-beta.1', '^2.0.0'],
            ['2.0.0-beta.1', '^1.0.0'],
            ['1.0.0-rc.1', '1.0.0'],
            ['1.0.0', 'not-a-range'],
            ['not-a-version', '>=1.0.0'],
        ])('should reject %s for %s', async (version, range) => {
            await expect(check(version, range)).rejects.toMatchObject({ code: ApplicationErrorCode.VERSION_MISMATCH });
        });
    });

    describe('optional dependencies', () => {
        it('should skip optional dependency when missing', async () => {
            const order: string[] = [];
            const app = new Application({
                modules: [
                    createModule('auth', {
                        order,
                        dependencies: [{ name: 'ldap', optional: true }],
                    }),
                ],
            });

            await app.setup();
            expect(order).toEqual(['auth']);
        });

        it('should resolve optional dependency when present', async () => {
            const order: string[] = [];
            const app = new Application({
                modules: [
                    createModule('ldap', { version: '1.0.0', order }),
                    createModule('auth', {
                        order,
                        dependencies: [{ name: 'ldap', optional: true }],
                    }),
                ],
            });

            await app.setup();
            expect(order).toEqual(['ldap', 'auth']);
        });

        it('should still validate version on optional dependency when present', async () => {
            expect.assertions(2);

            const app = new Application({
                modules: [
                    createModule('ldap', { version: '1.0.0' }),
                    createModule('auth', {
                        dependencies: [{
                            name: 'ldap',
                            optional: true,
                            version: '>=2.0.0',
                        }],
                    }),
                ],
            });

            try {
                await app.setup();
            } catch (error) {
                expect(error).toBeInstanceOf(ApplicationError);
                expect((error as ApplicationError).code).toBe(ApplicationErrorCode.VERSION_MISMATCH);
            }
        });
    });

    describe('no version constraint', () => {
        it('should skip version check when dependency has no version constraint', async () => {
            const order: string[] = [];
            const app = new Application({
                modules: [
                    createModule('db', { version: '1.0.0', order }),
                    createModule('auth', {
                        order,
                        dependencies: [{ name: 'db' }],
                    }),
                ],
            });

            await app.setup();
            expect(order).toEqual(['db', 'auth']);
        });

        it('should skip version check for string dependencies', async () => {
            const order: string[] = [];
            const app = new Application({
                modules: [
                    createModule('db', { version: '1.0.0', order }),
                    createModule('auth', {
                        order,
                        dependencies: ['db'],
                    }),
                ],
            });

            await app.setup();
            expect(order).toEqual(['db', 'auth']);
        });
    });
});

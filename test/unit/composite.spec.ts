import { describe, expect, it } from 'vitest';
import {
    Application,
    ApplicationErrorCode,
    ModuleStatus,
    defineModule,
} from '../../src';
import type { IModule } from '../../src';

// Loaded through the default import function of the application.
function toPackageName(source: string): string {
    return `data:text/javascript,${encodeURIComponent(source)}`;
}

function createModule(name: string, order: string[], extra: Partial<IModule> = {}): IModule {
    return {
        name,
        async setup() {
            order.push(`+${name}`);
        },
        async teardown() {
            order.push(`-${name}`);
        },
        ...extra,
    };
}

describe('composite modules', () => {
    it('should set up and tear down nested sub-modules in dependency order', async () => {
        const order: string[] = [];
        const app = new Application({
            modules: [
                createModule('auth', order, {
                    dependencies: ['client'],
                    modules: [
                        createModule('client', order, {
                            dependencies: ['hook'],
                            modules: [createModule('hook', order)],
                        }),
                    ],
                }),
            ],
        });

        expect(app.getModuleStatus('hook')).toBe(ModuleStatus.Pending);

        await app.setup();
        await app.teardown();

        expect(order).toEqual(['+hook', '+client', '+auth', '-auth', '-client', '-hook']);
    });

    it('should let other modules depend on a sub-module', async () => {
        const order: string[] = [];
        const app = new Application({
            modules: [
                createModule('http', order, { dependencies: ['client'] }),
                createModule('auth', order, { modules: [createModule('client', order)] }),
            ],
        });

        await app.setup();

        expect(order.indexOf('+client')).toBeLessThan(order.indexOf('+http'));
    });

    it('should derive sub-modules from the options of a module factory', async () => {
        const order: string[] = [];
        const Auth = defineModule<{ name: string }>({
            defaults: { name: 'client' },
            factory: (options) => createModule('auth', order, {
                dependencies: [options.name],
                modules: [createModule(options.name, order)],
            }),
        });

        await new Application({ modules: [Auth({ name: 'custom' })] }).setup();
        await new Application({ modules: [Auth(false)] }).setup();

        expect(order).toEqual(['+custom', '+auth']);
    });

    it('should visit a shared sub-module once', () => {
        let visits = 0;
        const shared: IModule = {
            name: 'shared',
            get modules() {
                visits++;

                return [];
            },
            async setup() { /* noop */ },
        };
        const order: string[] = [];
        const app = new Application({
            modules: [
                createModule('a', order, { modules: [shared] }),
                createModule('b', order, { modules: [shared] }),
            ],
        });

        expect(app.getStatus().size).toBe(3);
        expect(visits).toBe(1);
    });

    describe('external packages', () => {
        // the default import function resolves a data: url to a fixed module instance
        const source = `
            const name = import.meta.url;
            export default () => ({
                name,
                dependencies: ['child'],
                modules: [{ name: 'child', async setup() {} }],
                async setup() {},
            });
        `;

        it('should track sub-modules of an external module', async () => {
            const app = new Application({ modules: [toPackageName(source)] });

            await app.setup();

            expect(app.getModuleStatus('child')).toBe(ModuleStatus.Ready);
        });

        it('should replace sub-modules on re-resolution', async () => {
            const name = toPackageName(source);
            const app = new Application({ modules: [name] });

            await app.setup();
            await app.teardown();
            await app.setup({ resolveCache: false });

            expect(Object.fromEntries(app.getStatus())).toEqual({
                [name]: ModuleStatus.Ready,
                child: ModuleStatus.Ready,
            });
        });

        it('should replace a sub-module which the package no longer bundles', async () => {
            // every call bundles a differently named child in the same, mutated module
            const name = toPackageName(`
                let calls = 0;
                const module = { name: import.meta.url, async setup() {} };
                export default () => {
                    module.modules = [{ name: 'child' + (++calls), async setup() {} }];
                    return module;
                };
            `);
            const app = new Application({ modules: [name] });

            await app.setup();
            await app.setup({ resolveCache: false });

            expect(Array.from(app.getStatus().keys()).sort()).toEqual(['child2', name].sort());
        });

        it('should respect the package name of a dependency on re-resolution', async () => {
            const redis = toPackageName("export default { name: 'redis', async setup() {} };");
            const name = toPackageName(`
                export default {
                    name: import.meta.url,
                    dependencies: ['child'],
                    modules: [{
                        name: 'child',
                        dependencies: [{ name: 'redis', package: ${JSON.stringify(redis)} }],
                        async setup() {},
                    }],
                    async setup() {},
                };
            `);
            const app = new Application({ modules: [name] });

            await app.setup();
            await app.setup({ resolveCache: false });

            expect(app.getModuleStatus('redis')).toBe(ModuleStatus.Ready);
        });

        it('should recover when the resolution is repeated after a failure', async () => {
            const redis = toPackageName(`
                let calls = 0;
                export default () => {
                    if (++calls === 1) throw new Error('not available');
                    return { name: 'redis', async setup() {} };
                };
            `);
            const name = toPackageName(`
                export default {
                    name: import.meta.url,
                    modules: [{
                        name: 'child',
                        dependencies: [{ name: 'redis', package: ${JSON.stringify(redis)} }],
                        async setup() {},
                    }],
                    async setup() {},
                };
            `);
            const app = new Application({ modules: [name] });

            await expect(app.setup()).rejects.toThrow('not available');
            await app.setup();

            expect(app.getStatus().size).toBe(3);
        });

        it('should keep a module of the host on re-resolution', async () => {
            const order: string[] = [];
            const app = new Application({ modules: [createModule('child', order), toPackageName(source)] });

            await app.setup();
            await app.setup({ resolveCache: false });

            expect(order).toEqual(['+child', '+child']);
        });
    });
});

describe('internal dependencies', () => {
    it('should reject when an internal dependency is not registered', async () => {
        const app = new Application({
            modules: [{
                name: 'database',
                dependencies: [{ name: 'logger', internal: true }],
                async setup() { /* noop */ },
            }],
        });

        await expect(app.setup()).rejects.toMatchObject({ code: ApplicationErrorCode.MODULE_NOT_FOUND });
    });
});

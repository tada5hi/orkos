import { describe, expect, it } from 'vitest';
import {
    Application,
    ApplicationError,
    ApplicationErrorCode,
    ModuleStatus,
} from '../../src';
import type { IModule } from '../../src';

const noop = async () => { /* noop */ };

function throwing(value: unknown) {
    return async () => {
        throw value;
    };
}

describe('failed teardown', () => {
    it('should tear down every module and reject with all failures', async () => {
        const errorA = new Error('a failed');
        const errorC = new Error('c failed');
        const app = new Application({
            modules: [
                {
                    name: 'a', 
                    setup: noop, 
                    teardown: throwing(errorA), 
                },
                {
                    name: 'b',
                    dependencies: ['a'],
                    setup: noop,
                    teardown: noop,
                },
                {
                    name: 'c',
                    dependencies: ['b'],
                    setup: noop,
                    teardown: throwing(errorC),
                },
            ],
        });

        await app.setup();

        const error = await app.teardown().catch((e: unknown) => e) as ApplicationError;

        expect(error).toBeInstanceOf(ApplicationError);
        expect(error.code).toBe(ApplicationErrorCode.MODULE_TEARDOWN_FAILED);
        expect(error.message).toContain('c, a');
        expect(error.errors).toEqual([errorC, errorA]);
        expect(Object.fromEntries(app.getStatus())).toEqual({
            a: ModuleStatus.Failed,
            b: ModuleStatus.TornDown,
            c: ModuleStatus.Failed,
        });
    });

    it('should call onError of the failing module only', async () => {
        const calls: unknown[] = [];
        const failure = new Error('close failed');
        const createModule = (name: string, teardown: IModule['teardown']): IModule => ({
            name,
            setup: noop,
            teardown,
            async onError(error, container) {
                calls.push([name, error, container]);
            },
        });
        const app = new Application({ modules: [createModule('a', throwing(failure)), createModule('b', noop)] });

        await app.setup();
        await expect(app.teardown()).rejects.toThrow(ApplicationError);

        expect(calls).toEqual([['a', failure, app.container]]);
    });

    it('should report the teardown failure when onError throws as well', async () => {
        const failure = new Error('close failed');
        const app = new Application({
            modules: [{
                name: 'a',
                setup: noop,
                teardown: throwing(failure),
                onError: throwing(new Error('hook failed')),
            }],
        });

        await app.setup();
        await expect(app.teardown()).rejects.toMatchObject({ errors: [failure] });
    });

    // a value without a prototype can not be converted to a string
    it.each(['closed', undefined, Object.create(null)])('should wrap a thrown value which is not an error', async (value) => {
        const closed: string[] = [];
        const app = new Application({
            modules: [
                {
                    name: 'a',
                    setup: noop,
                    async teardown() {
                        closed.push('a');
                    },
                },
                {
                    name: 'b',
                    dependencies: ['a'],
                    setup: noop,
                    teardown: throwing(value),
                },
            ],
        });

        await app.setup();

        const error = await app.teardown().catch((e: unknown) => e) as ApplicationError;

        expect(error.code).toBe(ApplicationErrorCode.MODULE_TEARDOWN_FAILED);
        expect(error.errors?.[0]).toBeInstanceOf(Error);
        expect(error.errors?.[0]?.cause).toBe(value);
        expect(closed).toEqual(['a']);
    });

    it('should not mask the setup error when the rollback fails', async () => {
        const app = new Application({
            modules: [
                {
                    name: 'a', 
                    setup: noop, 
                    teardown: throwing(new Error('close failed')), 
                },
                {
                    name: 'b', 
                    dependencies: ['a'], 
                    setup: throwing(new Error('setup failed')), 
                },
            ],
        });

        await expect(app.setup()).rejects.toThrow('setup failed');
        expect(app.getModuleStatus('a')).toBe(ModuleStatus.Failed);
    });
});

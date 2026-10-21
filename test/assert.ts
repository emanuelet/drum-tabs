import assert from "node:assert/strict";

export { assert };
export const assertEquals = assert.deepStrictEqual;
export function assertExists<T>(value: T, message?: string): asserts value is NonNullable<T> {
    assert(value !== null && value !== undefined, message);
}
export function assertStringIncludes(value: string, substring: string) {
    assert(value.includes(substring), `Expected ${JSON.stringify(value)} to include ${JSON.stringify(substring)}`);
}
function matchesError(error: unknown, ErrorClass?: new (...args: any[]) => Error, message?: string) {
    if (ErrorClass) assert(error instanceof ErrorClass);
    if (message) assert(error instanceof Error && error.message.includes(message));
    return true;
}
export function assertThrows(fn: () => unknown, ErrorClass?: new (...args: any[]) => Error, message?: string) {
    assert.throws(fn, (error) => matchesError(error, ErrorClass, message));
}
export async function assertRejects(fn: () => Promise<unknown>, ErrorClass?: new (...args: any[]) => Error, message?: string) {
    await assert.rejects(fn, (error) => matchesError(error, ErrorClass, message));
}

import * as reflect from 'jsii-reflect';
import { filterUndefined, submodulePath } from '../../src/docgen/schema';

function submodule(fqn: string): reflect.Submodule {
  // Only `fqn` is read by submodulePath, so a typed stub is enough.
  return { fqn } as reflect.Submodule;
}

describe('submodulePath', () => {
  test('is undefined when there is no submodule', () => {
    expect(submodulePath(undefined)).toBeUndefined();
  });

  test('strips the assembly name from a submodule fqn', () => {
    expect(submodulePath(submodule('lib.sub'))).toEqual('sub');
  });

  test('keeps nested submodule segments', () => {
    expect(submodulePath(submodule('lib.sub.nested'))).toEqual('sub.nested');
  });

  test('is undefined for a root-only fqn', () => {
    expect(submodulePath(submodule('lib'))).toBeUndefined();
  });
});

describe('filterUndefined', () => {
  test('drops keys whose value is undefined', () => {
    const result = filterUndefined({ a: 1, b: undefined });
    expect(result).toStrictEqual({ a: 1 });
    expect('b' in result).toBe(false);
  });

  test('keeps falsy values other than undefined', () => {
    expect(filterUndefined({ zero: 0, empty: '', nothing: null, no: false })).toStrictEqual({
      zero: 0,
      empty: '',
      nothing: null,
      no: false,
    });
  });
});

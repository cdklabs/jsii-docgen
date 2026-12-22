import * as reflect from 'jsii-reflect';
import { filterUndefined, submodulePath } from '../../src/docgen/schema';

test.each([
  [undefined, undefined],
  ['lib', undefined],
  ['lib.sub', 'sub'],
  ['lib.sub.nested', 'sub.nested'],
])('submodulePath of %s is %s', (fqn, expected) => {
  // submodulePath only reads fqn
  const submodule = fqn === undefined ? undefined : ({ fqn } as reflect.Submodule);
  expect(submodulePath(submodule)).toEqual(expected);
});

test('filterUndefined drops undefined values and keeps other falsy ones', () => {
  expect(filterUndefined({ a: undefined, zero: 0, empty: '', nothing: null, no: false })).toStrictEqual({
    zero: 0,
    empty: '',
    nothing: null,
    no: false,
  });
});

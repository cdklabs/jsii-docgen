import * as os from 'os';
import * as path from 'path';
import { CollectionKind, PrimitiveType, SchemaVersion, SPEC_FILE_NAME, TypeKind } from '@jsii/spec';
import * as fs from 'fs-extra';
import { Documentation, Language } from '../../../src';

const LIB = 'union-array-lib';

// An assembly with one property typed `Array<string | IOne>`
async function writeAssemblyDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'jsii-docgen-ts-'));
  const union = {
    union: {
      types: [
        { primitive: PrimitiveType.String },
        { fqn: `${LIB}.IOne` },
      ],
    },
  };

  const asm = {
    schema: SchemaVersion.LATEST,
    name: LIB,
    version: '1.0.0',
    description: LIB,
    license: 'Apache-2.0',
    homepage: `https://github.com/example/${LIB}`,
    repository: { type: 'git', url: `https://github.com/example/${LIB}.git` },
    author: { name: 'Example', roles: ['author'] },
    jsiiVersion: '5.9.0',
    fingerprint: LIB,
    targets: { js: { npm: LIB } },
    types: {
      [`${LIB}.IOne`]: {
        assembly: LIB,
        fqn: `${LIB}.IOne`,
        kind: TypeKind.Interface,
        name: 'IOne',
        docs: { summary: 'A member of the union.' },
        properties: [{
          abstract: true,
          immutable: true,
          name: 'label',
          type: { primitive: PrimitiveType.String },
        }],
      },
      [`${LIB}.Holder`]: {
        assembly: LIB,
        fqn: `${LIB}.Holder`,
        kind: TypeKind.Class,
        name: 'Holder',
        docs: { summary: 'Holds a list of union members.' },
        initializer: {},
        properties: [{
          immutable: true,
          name: 'items',
          type: { collection: { kind: CollectionKind.Array, elementtype: union } },
        }],
      },
    },
  };

  const pkgDir = path.join(dir, 'node_modules', LIB);
  await fs.mkdirp(pkgDir);
  await fs.writeJson(path.join(pkgDir, 'package.json'), { name: LIB, version: asm.version });
  await fs.writeJson(path.join(pkgDir, SPEC_FILE_NAME), asm);
  return dir;
}

test('parenthesizes a union inside an array in the TypeScript property table', async () => {
  const dir = await writeAssemblyDir();
  try {
    const docs = await Documentation.forAssembly(LIB, dir);
    const markdown = (await docs.toMarkdown({ language: Language.TYPESCRIPT })).render();
    expect(markdown).toContain('(string \\| <a href="#union-array-lib.IOne">IOne</a>)[]');
  } finally {
    await fs.remove(dir);
  }
});

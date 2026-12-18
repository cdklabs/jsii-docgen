import * as child from 'child_process';
import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs-extra';
import { Language, Documentation, UnInstallablePackageError, CorruptedAssemblyError, LanguageNotSupportedError, TransliterationError } from '../../../src';
import { extractPackageName } from '../../../src/docgen/view/documentation';
import { Assemblies } from '../assemblies';

const LIBRARIES = `${__dirname}/../../__fixtures__/libraries`;

describe('extractPackageName', () => {

  test('scope only', () => {
    expect(extractPackageName('@aws-cdk/aws-ecr')).toEqual('@aws-cdk/aws-ecr');
  });

  test('scope and version', () => {
    expect(extractPackageName('@aws-cdk/aws-ecr@1.100.1')).toEqual('@aws-cdk/aws-ecr');
  });

  test('no scope no version', () => {
    expect(extractPackageName('aws-cdk-lib')).toEqual('aws-cdk-lib');
  });

  test('version only', () => {
    expect(extractPackageName('aws-cdk-lib@1.100.1')).toEqual('aws-cdk-lib');
  });

});

test('package installation does not run lifecycle hooks, includes optional dependencies', async () => {
  const workdir = await fs.mkdtemp(path.join(os.tmpdir(), path.sep));
  const libraryName = 'construct-library';
  const libraryDir = path.join(LIBRARIES, libraryName);

  await fs.copy(libraryDir, workdir);

  const manifestPath = path.join(workdir, 'package.json');
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf-8'));

  const beacon = path.join(workdir, 'hook-ran-unexpected');
  try {

    // install the optional peer dep before attempting the package. This has to happen before it is declared as an
    // optional peer dependency below, because npm 11 does not install a package that is an optional peer.
    child.execSync('npm install --no-save cdk8s@^1.10.76', { cwd: workdir });

    // inject a postinstall hook
    manifest.scripts.postinstall = `touch ${beacon}`;
    // inject an optional peer dependency
    manifest.peerDependencies.cdk8s = '^1.10.76';
    manifest.peerDependenciesMeta = { cdk8s: { optional: true } };
    // write out the new manifest file...
    await fs.writeFile(manifestPath, JSON.stringify(manifest));

    // create the package (the fixture is an npm project)
    child.execSync('npm run package', { cwd: workdir });

    // this should succeed because the failure script should be ignored
    const docs = await Documentation.forPackage(
      path.join(workdir, 'dist', 'js', `${libraryName}@0.0.0.jsii.tgz`),
      {
        verbose: false,
        _postInstall: (dir) => expect(fs.pathExists(path.join(dir, 'node_modules', 'cdk8s'))).resolves.toBeTruthy(),
      });
    try {
      const markdown = await docs.toMarkdown({ language: Language.TYPESCRIPT });
      expect(markdown.render()).toMatchSnapshot();

      // The postinstall hook shouldn't have run, so touchfile shouldn't have been created.
      await expect(fs.pathExists(beacon)).resolves.toBeFalsy();
    } finally {
      await docs.cleanup();
    }
  } finally {
    await fs.remove(workdir);
  }
});

// This test is only relevant when running on non-macOS platforms.
(process.platform === 'darwin' ? test.skip : test)('package installation uses --force when EBADPLATFORM is encountered', async () => {
  // The package has a hard dependency on fsevents, which only supports macOS platforms.
  const docs = await Documentation.forPackage(
    '@richkang/cdk-construct-network-firewall-textfile-rules@0.1.2',
    { verbose: false },
  );
  const markdown = await docs.toMarkdown({ language: Language.TYPESCRIPT });
  expect(markdown.render()).toMatchSnapshot();
});

describe('python', () => {
  test('for package', async () => {
    const docs = await Documentation.forPackage('@aws-cdk/aws-ecr@1.106.0', { verbose: false });
    try {
      const json = await docs.toJson({ language: Language.PYTHON });
      const markdown = await docs.toMarkdown({ language: Language.PYTHON });

      expect(json.content).toMatchSnapshot();
      expect(markdown.render()).toMatchSnapshot();
    } finally {
      await docs.cleanup();
    }
  });

  test('snapshot - root module', async () => {
    const docs = await Documentation.forAssembly('@aws-cdk/aws-ecr', Assemblies.AWSCDK_1_106_0);
    const markdown = await docs.toMarkdown({ language: Language.PYTHON });
    expect(markdown.render()).toMatchSnapshot();
  });

  test('snapshot - submodules', async () => {
    const docs = await Documentation.forAssembly('aws-cdk-lib', Assemblies.AWSCDK_1_106_0);
    try {
      const markdown = await docs.toMarkdown({ language: Language.PYTHON, submodule: 'aws_eks' });
      expect(markdown.render()).toMatchSnapshot();
    } finally {
      await docs.cleanup();
    }
  });

  test('snapshot - with dependencies', async () => {
    const docs = await Documentation.forPackage('cdk8s-jenkins@0.0.556');
    try {
      const markdown = await docs.toMarkdown({ language: Language.PYTHON });
      expect(markdown.render()).toMatchSnapshot();
    } finally {
      await docs.cleanup();
    }
  });

});

describe('typescript', () => {
  test('for package', async () => {
    const docs = await Documentation.forPackage('@aws-cdk/aws-ecr@1.106.0', { verbose: false });
    try {
      const markdown = await docs.toMarkdown({ language: Language.TYPESCRIPT });
      expect(markdown.render()).toMatchSnapshot();
    } finally {
      await docs.cleanup();
    }
  });

  test('snapshot - single module', async () => {
    const docs = await Documentation.forAssembly('@aws-cdk/aws-ecr', Assemblies.AWSCDK_1_106_0);
    const markdown = await docs.toMarkdown({ language: Language.TYPESCRIPT });
    expect(markdown.render()).toMatchSnapshot();
  });

  test('snapshot - submodules', async () => {
    const docs = await Documentation.forAssembly('aws-cdk-lib', Assemblies.AWSCDK_1_106_0);
    const markdown = await docs.toMarkdown({ language: Language.TYPESCRIPT, submodule: 'aws_eks' });
    expect(markdown.render()).toMatchSnapshot();
  });

  test('snapshot - nested submodules', async () => {
    const docs = await Documentation.forAssembly('cdk-nag', Assemblies.AWSCDK_1_106_0);
    const markdown = await docs.toMarkdown({ language: Language.TYPESCRIPT, submodule: 'rules.apigw' });
    expect(markdown.render()).toMatchSnapshot();
  });
});

describe('java', () => {
  test('for package', async () => {
    const docs = await Documentation.forPackage('@aws-cdk/aws-ecr@1.106.0', { verbose: false });
    try {
      const markdown = await docs.toMarkdown({ language: Language.JAVA });
      expect(markdown.render()).toMatchSnapshot();
    } finally {
      await docs.cleanup();
    }
  });

  test('snapshot - root module', async () => {
    const docs = await Documentation.forAssembly('@aws-cdk/aws-ecr', Assemblies.AWSCDK_1_106_0);
    const markdown = await docs.toMarkdown({ language: Language.JAVA });
    expect(markdown.render()).toMatchSnapshot();
  });

  test('snapshot - submodules', async () => {
    const docs = await Documentation.forAssembly('aws-cdk-lib', Assemblies.AWSCDK_1_106_0);
    const markdown = await docs.toMarkdown({ language: Language.JAVA, submodule: 'aws_eks' });
    expect(markdown.render()).toMatchSnapshot();
  });

  test('snapshot - submodules 2', async () => {
    const docs = await Documentation.forAssembly('monocdk', Assemblies.AWSCDK_1_106_0);
    const markdown = await docs.toMarkdown({ language: Language.JAVA, submodule: 'aws_eks' });
    expect(markdown.render()).toMatchSnapshot();
  });
});

describe('csharp', () => {
  test('for package', async () => {
    const docs = await Documentation.forPackage('@aws-cdk/aws-ecr@1.106.0', { verbose: false });
    try {
      const markdown = await docs.toMarkdown({ language: Language.CSHARP });
      expect(markdown.render()).toMatchSnapshot();
    } finally {
      await docs.cleanup();
    }
  });

  test('snapshot - root module', async () => {
    const docs = await Documentation.forAssembly('@aws-cdk/aws-ecr', Assemblies.AWSCDK_1_106_0);
    const markdown = await docs.toMarkdown({ language: Language.CSHARP });
    expect(markdown.render()).toMatchSnapshot();
  });

  test('snapshot - submodules', async () => {
    const docs = await Documentation.forAssembly('aws-cdk-lib', Assemblies.AWSCDK_1_106_0);
    const markdown = await docs.toMarkdown({ language: Language.CSHARP, submodule: 'aws_eks' });
    expect(markdown.render()).toMatchSnapshot();
  });

  test('snapshot - submodules 2', async () => {
    const docs = await Documentation.forAssembly('monocdk', Assemblies.AWSCDK_1_106_0);
    const markdown = await docs.toMarkdown({ language: Language.CSHARP, submodule: 'aws_eks' });
    expect(markdown.render()).toMatchSnapshot();
  });
});

describe('go', () => {
  test('for package', async () => {
    const docs = await Documentation.forPackage('constructs@10.0.78', { verbose: false });
    try {
      const markdown = await docs.toMarkdown({ language: Language.GO });
      expect(markdown.render()).toMatchSnapshot();
    } finally {
      await docs.cleanup();
    }
  });

  test('snapshot - root module', async () => {
    const docs = await Documentation.forAssembly('constructs', Assemblies.AWSCDK_1_106_0);
    const markdown = await docs.toMarkdown({ language: Language.GO });
    expect(markdown.render()).toMatchSnapshot();
  });

  test('snapshot - submodules', async () => {
    const docs = await Documentation.forAssembly('aws-cdk-lib', Assemblies.AWSCDK_1_106_0);
    const markdown = await docs.toMarkdown({ language: Language.GO, submodule: 'aws_eks' });
    expect(markdown.render()).toMatchSnapshot();
  });

  test('snapshot - submodules 2', async () => {
    const docs = await Documentation.forAssembly('monocdk', Assemblies.AWSCDK_1_106_0);
    const markdown = await docs.toMarkdown({ language: Language.GO, submodule: 'aws_eks' });
    expect(markdown.render()).toMatchSnapshot();
  });
});

test('throws uninstallable error on dependency conflict', async () => {
  // this package declares a fixed peerDependency on constructs, which conflicts with its other dependencies
  return expect(Documentation.forPackage('cdk8s-mongo-sts@0.0.5', { verbose: false })).rejects.toThrow(UnInstallablePackageError);
});

test('throws uninstallable error on missing spec in dependencies', async () => {
  // this package has a corrupt package.json that doesn't contain a spec for some dependencies
  return expect(Documentation.forPackage('cdk-codepipeline-bitbucket-build-result-reporter@0.0.7', { verbose: false })).rejects.toThrow(UnInstallablePackageError);
});

test('throws corrupt assembly', async () => {
  const docs = await Documentation.forPackage('@epilot/cdk-constructs@1.0.7', { verbose: false });
  // this package accepts an unexported HttpApiProps in a constructor
  await expect(docs.toMarkdown({ language: Language.TYPESCRIPT })).rejects.toThrow(CorruptedAssemblyError);
  await expect(docs.toJson({ language: Language.TYPESCRIPT })).rejects.toThrow(CorruptedAssemblyError);
});

test('throws corrupt assembly 2', async () => {
  const docs = await Documentation.forPackage('@pahud/cdktf-aws-ecs@v0.1.35', { verbose: false });
  // this package had a peerDependency which underwent a breaking change in a minor version (cdktf.ComplexObject interface was removed)
  await expect(docs.toMarkdown({ language: Language.TYPESCRIPT })).rejects.toThrow(CorruptedAssemblyError);
  await expect(docs.toJson({ language: Language.TYPESCRIPT })).rejects.toThrow(CorruptedAssemblyError);
});

test('throws corrupted assembly when a peer dependency assembly is missing a type', async () => {

  // this package version was built when `IKeyRef` was part of `aws-cdk-lib.aws_kms`. it has since moved into a different modules, making this assembly no longer viable.
  // see https://github.com/aws/aws-cdk/pull/35971
  const docs = await Documentation.forPackage('@aws-cdk/aws-apprunner-alpha@v2.219.0-alpha.0', { verbose: false });
  await expect(docs.toMarkdown({ language: Language.TYPESCRIPT })).rejects.toThrow(CorruptedAssemblyError);
  await expect(docs.toJson({ language: Language.TYPESCRIPT })).rejects.toThrow(CorruptedAssemblyError);

});

test('throws corrupted assembly when a dependency assembly is missing', async () => {

  // see https://github.com/aws/modern-data-architecture-accelerator/issues/18
  const docs = await Documentation.forPackage('@aws-mdaa/sm-studio-domain-l3-construct@1.2.0', { verbose: false });
  await expect(docs.toMarkdown({ language: Language.TYPESCRIPT })).rejects.toThrow(CorruptedAssemblyError);
  await expect(docs.toJson({ language: Language.TYPESCRIPT })).rejects.toThrow(CorruptedAssemblyError);

});

test('throws unsupported language with invalid config', async () => {
  // package doesn't support Go and should throw with corresponding error
  const docs = await Documentation.forPackage('@aws-cdk/pipelines@v1.144.0', { verbose: false });
  await expect(docs.toMarkdown({ language: Language.GO })).rejects.toThrow(LanguageNotSupportedError);
  await expect(docs.toJson({ language: Language.GO })).rejects.toThrow(LanguageNotSupportedError);
});

test('throws transliteration error when tablet was generated before rosetta supported go', async () => {
  const docs = await Documentation.forPackage('aws-cdk-lib@2.16.0', { verbose: false });
  await expect(docs.toMarkdown({ language: Language.GO })).rejects.toThrow(TransliterationError);
  await expect(docs.toJson({ language: Language.GO })).rejects.toThrow(TransliterationError);
});

test('does not throw if unrelated assembly is corrupted', async () => {
  const docs = await Documentation.forAssembly(
    '@aws-cdk/region-info',
    path.join(__dirname, '..', '..', '__fixtures__', 'corrupted', 'corrupted-unrelated-assembly'),
  );
  const json = await docs.toJson({ language: Language.PYTHON });
  expect(json).toMatchSnapshot();
});

test('performance on large modules', async () => {
  const docs = await Documentation.forPackage('@cdktf/provider-aws@4.0.1', { verbose: false });
  // the assertion here is simply finishing the rendering in time.
  await docs.toMarkdown({ language: Language.PYTHON, submodule: 'wafv2' });
});

test('does not reach headerSize limit for modules with method param examples', async () => {
  // this module includes @example information for a method parameter
  // at @aws-cdk/aws-apigateway.ProxyResource.addMethod.parameter.requestModels
  const docs = await Documentation.forPackage('@aws-cdk/aws-apigateway@1.47.0', { verbose: false });
  // the assertion here is simply that the rendering succeeds
  await docs.toMarkdown({ language: Language.PYTHON });
});

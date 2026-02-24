import * as fs from 'fs';
import * as path from 'path';
import { runCapture, sha256File, downloadFile, tmpDir, sedRegex } from './utils';

export interface HomebrewOptions {
  tap: string;          // e.g. "spqw/homebrew-tap"
  formula: string;      // e.g. "vcopilot"
  repo: string;         // e.g. "spqw/lib-copilot"
  tag: string;          // e.g. "v1.0.7"
  asset: string;        // e.g. "vcopilot-1.0.7.tgz"
  desc?: string;        // formula description
  license?: string;     // license identifier
  dependsOn?: string[]; // brew dependencies
  bin?: string;         // binary name
}

function validate(opts: HomebrewOptions): void {
  const required: (keyof HomebrewOptions)[] = ['tap', 'formula', 'repo', 'tag', 'asset'];
  for (const key of required) {
    if (!opts[key]) {
      throw new Error(`Missing required option: --${key}`);
    }
  }
}

export async function publishHomebrew(opts: HomebrewOptions): Promise<void> {
  validate(opts);

  const version = opts.tag.replace(/^v/, '');
  const assetUrl = `https://github.com/${opts.repo}/releases/download/${opts.tag}/${opts.asset}`;
  const formulaName = opts.formula;
  const className = formulaName.charAt(0).toUpperCase() + formulaName.slice(1).replace(/-([a-z])/g, (_, c) => c.toUpperCase());

  // 1. Download the asset to compute SHA256
  console.error(`Downloading ${assetUrl}...`);
  const tmp = tmpDir();
  const assetPath = path.join(tmp, opts.asset);
  await downloadFile(assetUrl, assetPath);

  const sha256 = sha256File(assetPath);
  console.error(`SHA256: ${sha256}`);

  // 2. Clone the tap repo
  console.error(`Cloning tap ${opts.tap}...`);
  const tapDir = tmpDir();
  runCapture(`git clone https://github.com/${opts.tap}.git "${tapDir}"`);

  const formulaPath = path.join(tapDir, 'Formula', `${formulaName}.rb`);

  // 3. Create or update the formula
  if (fs.existsSync(formulaPath)) {
    // Update existing formula
    console.error(`Updating formula ${formulaName}.rb...`);
    sedRegex(formulaPath, /url ".*"/, `url "${assetUrl}"`);
    sedRegex(formulaPath, /sha256 ".*"/, `sha256 "${sha256}"`);
  } else {
    // Create new formula
    console.error(`Creating formula ${formulaName}.rb...`);
    fs.mkdirSync(path.join(tapDir, 'Formula'), { recursive: true });

    const deps = (opts.dependsOn || ['node']).map(d => `  depends_on "${d}"`).join('\n');
    const binName = opts.bin || formulaName;
    const desc = opts.desc || `${formulaName} CLI tool`;
    const license = opts.license || 'MIT';

    const formula = `class ${className} < Formula
  desc "${desc}"
  homepage "https://github.com/${opts.repo}"
  url "${assetUrl}"
  sha256 "${sha256}"
  license "${license}"

${deps}

  def install
    system "npm", "install", "--production", *std_npm_args
    bin.install_symlink libexec/"bin/${binName}"
  end

  test do
    assert_match "${formulaName}", shell_output("\#{bin}/${binName} --help 2>&1", 0)
  end
end
`;
    fs.writeFileSync(formulaPath, formula);
  }

  // 4. Commit and push
  runCapture(`git -C "${tapDir}" add Formula/${formulaName}.rb`);

  // Check if there are changes to commit
  try {
    runCapture(`git -C "${tapDir}" diff --cached --quiet`);
    console.error('Formula is already up to date.');
  } catch {
    runCapture(`git -C "${tapDir}" commit -m "${formulaName} ${version}"`);
    runCapture(`git -C "${tapDir}" push`);
    console.error(`Pushed ${formulaName} ${version} to ${opts.tap}`);
  }

  // 5. Cleanup
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.rmSync(tapDir, { recursive: true, force: true });

  console.log(`homebrew: ${opts.tap}/${formulaName}@${version}`);
}

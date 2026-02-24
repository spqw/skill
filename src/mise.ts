import * as fs from 'fs';
import * as path from 'path';
import { runCapture, tmpDir } from './utils';

export interface MiseOptions {
  pluginRepo: string;   // e.g. "spqw/asdf-vcopilot"
  repo: string;         // e.g. "spqw/lib-copilot"
  tool: string;         // e.g. "vcopilot"
  asset: string;        // e.g. "vcopilot-{version}.tgz"
  type: 'npm' | 'binary';
}

function validate(opts: MiseOptions): void {
  const required: (keyof MiseOptions)[] = ['pluginRepo', 'repo', 'tool', 'asset'];
  for (const key of required) {
    if (!opts[key]) {
      throw new Error(`Missing required option: --${key.replace(/([A-Z])/g, '-$1').toLowerCase()}`);
    }
  }
}

function generateUtils(repo: string, tool: string, assetTemplate: string): string {
  return `#!/usr/bin/env bash
set -euo pipefail

GH_REPO="https://github.com/${repo}"
TOOL_NAME="${tool}"

fail() {
  echo -e "asdf-\${TOOL_NAME}: $*" >&2
  exit 1
}

sort_versions() {
  sed 'h; s/[+-]/\\x00/g; s/[^[:digit:][:space:]\\x00]//g; s/^\\s//; G; s/\\n/ /' |
    sort -t. -k 1,1n -k 2,2n -k 3,3n -k 4,4n |
    awk '{print $2}'
}

list_github_tags() {
  git ls-remote --tags --refs "\${GH_REPO}" |
    grep -o 'refs/tags/.*' |
    cut -d/ -f3- |
    sed 's/^v//'
}

list_all_versions() {
  list_github_tags
}

download_release() {
  local version="$1"
  local filename="$2"
  local asset="${assetTemplate.replace('{version}', '${version}')}"
  local url="\${GH_REPO}/releases/download/v\${version}/\${asset}"

  echo "* Downloading \${TOOL_NAME} release \${version}..."

  local curl_opts=(-fsSL)
  if [ -n "\${GITHUB_API_TOKEN:-}" ]; then
    curl_opts+=(-H "Authorization: token \${GITHUB_API_TOKEN}")
  fi

  curl "\${curl_opts[@]}" -o "\${filename}" "\${url}" || fail "Could not download \${url}"
}
`;
}

function generateListAll(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

current_script_path=\${BASH_SOURCE[0]}
plugin_dir=$(dirname "$(dirname "\${current_script_path}")")

# shellcheck source=../lib/utils.bash
source "\${plugin_dir}/lib/utils.bash"

list_all_versions | sort_versions | xargs echo
`;
}

function generateDownload(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

current_script_path=\${BASH_SOURCE[0]}
plugin_dir=$(dirname "$(dirname "\${current_script_path}")")

# shellcheck source=../lib/utils.bash
source "\${plugin_dir}/lib/utils.bash"

mkdir -p "\${ASDF_DOWNLOAD_PATH}"

release_file="\${ASDF_DOWNLOAD_PATH}/\${TOOL_NAME}-\${ASDF_INSTALL_VERSION}.tgz"

download_release "\${ASDF_INSTALL_VERSION}" "\${release_file}"
`;
}

function generateInstallNpm(tool: string): string {
  return `#!/usr/bin/env bash
set -euo pipefail

current_script_path=\${BASH_SOURCE[0]}
plugin_dir=$(dirname "$(dirname "\${current_script_path}")")

# shellcheck source=../lib/utils.bash
source "\${plugin_dir}/lib/utils.bash"

if [ "\${ASDF_INSTALL_TYPE}" != "version" ]; then
  fail "asdf-\${TOOL_NAME} supports release installs only"
fi

(
  mkdir -p "\${ASDF_INSTALL_PATH}"

  release_file="\${ASDF_DOWNLOAD_PATH}/\${TOOL_NAME}-\${ASDF_INSTALL_VERSION}.tgz"

  npm install --global --prefix "\${ASDF_INSTALL_PATH}" "\${release_file}"

  test -x "\${ASDF_INSTALL_PATH}/bin/${tool}" ||
    fail "Expected \${ASDF_INSTALL_PATH}/bin/${tool} to be executable."

  echo "\${TOOL_NAME} \${ASDF_INSTALL_VERSION} installation was successful!"
) || (
  rm -rf "\${ASDF_INSTALL_PATH}"
  fail "An error occurred while installing \${TOOL_NAME} \${ASDF_INSTALL_VERSION}."
)
`;
}

function generateInstallBinary(tool: string): string {
  return `#!/usr/bin/env bash
set -euo pipefail

current_script_path=\${BASH_SOURCE[0]}
plugin_dir=$(dirname "$(dirname "\${current_script_path}")")

# shellcheck source=../lib/utils.bash
source "\${plugin_dir}/lib/utils.bash"

if [ "\${ASDF_INSTALL_TYPE}" != "version" ]; then
  fail "asdf-\${TOOL_NAME} supports release installs only"
fi

(
  mkdir -p "\${ASDF_INSTALL_PATH}/bin"

  release_file="\${ASDF_DOWNLOAD_PATH}/\${TOOL_NAME}-\${ASDF_INSTALL_VERSION}.tgz"

  tar -xzf "\${release_file}" -C "\${ASDF_INSTALL_PATH}/bin" --strip-components=1 2>/dev/null ||
    tar -xzf "\${release_file}" -C "\${ASDF_INSTALL_PATH}/bin"

  chmod +x "\${ASDF_INSTALL_PATH}/bin/${tool}"

  test -x "\${ASDF_INSTALL_PATH}/bin/${tool}" ||
    fail "Expected \${ASDF_INSTALL_PATH}/bin/${tool} to be executable."

  echo "\${TOOL_NAME} \${ASDF_INSTALL_VERSION} installation was successful!"
) || (
  rm -rf "\${ASDF_INSTALL_PATH}"
  fail "An error occurred while installing \${TOOL_NAME} \${ASDF_INSTALL_VERSION}."
)
`;
}

function generateLatestStable(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

current_script_path=\${BASH_SOURCE[0]}
plugin_dir=$(dirname "$(dirname "\${current_script_path}")")

# shellcheck source=../lib/utils.bash
source "\${plugin_dir}/lib/utils.bash"

list_all_versions |
  sort_versions |
  grep -vE '(rc|beta|alpha|dev|pre)' |
  tail -1 |
  xargs echo
`;
}

export async function publishMise(opts: MiseOptions): Promise<void> {
  validate(opts);

  // Check if the plugin repo already exists on GitHub
  let repoExists = false;
  try {
    runCapture(`gh repo view ${opts.pluginRepo} --json name 2>/dev/null`);
    repoExists = true;
  } catch {}

  if (repoExists) {
    // Clone, regenerate, and push if changed
    console.error(`Plugin repo ${opts.pluginRepo} exists. Updating...`);
    const workDir = tmpDir();
    runCapture(`git clone https://github.com/${opts.pluginRepo}.git "${workDir}"`);

    writePluginFiles(workDir, opts);

    // Check for changes
    runCapture(`git -C "${workDir}" add -A`);
    try {
      runCapture(`git -C "${workDir}" diff --cached --quiet`);
      console.error('Plugin is already up to date.');
    } catch {
      runCapture(`git -C "${workDir}" commit -m "update plugin scripts"`);
      runCapture(`git -C "${workDir}" push`);
      console.error(`Pushed updates to ${opts.pluginRepo}`);
    }

    fs.rmSync(workDir, { recursive: true, force: true });
  } else {
    // Create from scratch
    console.error(`Creating plugin repo ${opts.pluginRepo}...`);
    const workDir = tmpDir();

    writePluginFiles(workDir, opts);

    runCapture(`git -C "${workDir}" init`);
    runCapture(`git -C "${workDir}" add -A`);
    runCapture(`git -C "${workDir}" commit -m "initial asdf/mise plugin for ${opts.tool}"`);

    const [owner, name] = opts.pluginRepo.split('/');
    runCapture(`gh repo create ${opts.pluginRepo} --public --source="${workDir}" --push --description "asdf/mise plugin for ${opts.tool}"`);

    fs.rmSync(workDir, { recursive: true, force: true });
    console.error(`Created ${opts.pluginRepo}`);
  }

  console.log(`mise: ${opts.pluginRepo} (${opts.tool})`);
  console.log(`  install: mise plugin install ${opts.tool} https://github.com/${opts.pluginRepo}`);
  console.log(`  use:     mise use -g ${opts.tool}@latest`);
}

function writePluginFiles(dir: string, opts: MiseOptions): void {
  const binDir = path.join(dir, 'bin');
  const libDir = path.join(dir, 'lib');
  fs.mkdirSync(binDir, { recursive: true });
  fs.mkdirSync(libDir, { recursive: true });

  fs.writeFileSync(path.join(libDir, 'utils.bash'), generateUtils(opts.repo, opts.tool, opts.asset));

  const scripts: Record<string, string> = {
    'list-all': generateListAll(),
    'download': generateDownload(),
    'install': opts.type === 'npm' ? generateInstallNpm(opts.tool) : generateInstallBinary(opts.tool),
    'latest-stable': generateLatestStable(),
  };

  for (const [name, content] of Object.entries(scripts)) {
    const filePath = path.join(binDir, name);
    fs.writeFileSync(filePath, content);
    fs.chmodSync(filePath, 0o755);
  }
}

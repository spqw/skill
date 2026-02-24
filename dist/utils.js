"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.run = run;
exports.runCapture = runCapture;
exports.sha256File = sha256File;
exports.downloadFile = downloadFile;
exports.tmpDir = tmpDir;
exports.sedInPlace = sedInPlace;
exports.sedRegex = sedRegex;
const child_process_1 = require("child_process");
const crypto = __importStar(require("crypto"));
const https = __importStar(require("https"));
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const os = __importStar(require("os"));
function run(cmd, opts) {
    const stdio = opts?.silent ? 'pipe' : 'inherit';
    try {
        const result = (0, child_process_1.execSync)(cmd, {
            encoding: 'utf-8',
            cwd: opts?.cwd,
            stdio: stdio === 'inherit' ? ['ignore', 'inherit', 'inherit'] : ['ignore', 'pipe', 'pipe'],
        });
        return (result || '').trim();
    }
    catch (err) {
        if (opts?.silent)
            return '';
        throw err;
    }
}
function runCapture(cmd, opts) {
    return (0, child_process_1.execSync)(cmd, { encoding: 'utf-8', cwd: opts?.cwd, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}
function sha256File(filePath) {
    const data = fs.readFileSync(filePath);
    return crypto.createHash('sha256').update(data).digest('hex');
}
function downloadFile(url, dest) {
    return new Promise((resolve, reject) => {
        const file = fs.createWriteStream(dest);
        const request = (reqUrl) => {
            https.get(reqUrl, { headers: { 'User-Agent': 'skill-cli' } }, (res) => {
                if (res.statusCode === 301 || res.statusCode === 302) {
                    const location = res.headers.location;
                    if (location) {
                        request(location);
                        return;
                    }
                }
                if (res.statusCode !== 200) {
                    reject(new Error(`Download failed: HTTP ${res.statusCode} for ${reqUrl}`));
                    return;
                }
                res.pipe(file);
                file.on('finish', () => { file.close(); resolve(); });
            }).on('error', reject);
        };
        request(url);
    });
}
function tmpDir() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'skill-'));
}
function sedInPlace(file, search, replace) {
    let content = fs.readFileSync(file, 'utf-8');
    content = content.replace(new RegExp(escapeRegex(search)), replace);
    fs.writeFileSync(file, content);
}
function escapeRegex(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
/** Regex-based sed: search is already a regex pattern string */
function sedRegex(file, pattern, replacement) {
    let content = fs.readFileSync(file, 'utf-8');
    content = content.replace(pattern, replacement);
    fs.writeFileSync(file, content);
}
//# sourceMappingURL=utils.js.map
#!/usr/bin/env node

/**
 * Asset Library Manager — CLI tool for managing the OSPREY clinical asset library.
 *
 * Commands:
 *   node scripts/manage-assets.js add <file> --system <bodySystem> --exam <examType> --finding <name> [options]
 *   node scripts/manage-assets.js list [--system <bodySystem>] [--type <video|audio|image>] [--tag <tag>]
 *   node scripts/manage-assets.js validate
 *   node scripts/manage-assets.js sync
 *   node scripts/manage-assets.js info <assetId>
 *   node scripts/manage-assets.js remove <assetId>
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ASSETS_DIR = path.join(__dirname, '..', 'assets');
const MANIFEST_PATH = path.join(ASSETS_DIR, 'manifest.json');
const PUBLIC_EXAM_DIR = path.join(__dirname, '..', 'frontend', 'public', 'exam');

// ─── Helpers ──────────────────────────────────────────────

function loadManifest() {
  return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
}

function saveManifest(manifest) {
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n');
}

function getMimeType(ext) {
  const map = {
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
  };
  return map[ext.toLowerCase()] || null;
}

function getAssetType(ext) {
  if (['.mp4', '.webm', '.mov'].includes(ext)) return 'video';
  if (['.mp3', '.wav', '.ogg'].includes(ext)) return 'audio';
  if (['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg'].includes(ext)) return 'image';
  return null;
}

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function parseArgs(args) {
  const parsed = { _: [] };
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) {
      const key = args[i].slice(2);
      const next = args[i + 1];
      if (next && !next.startsWith('--')) {
        parsed[key] = next;
        i++;
      } else {
        parsed[key] = true;
      }
    } else {
      parsed._.push(args[i]);
    }
  }
  return parsed;
}

// ─── Commands ─────────────────────────────────────────────

/**
 * ADD — Copy a media file into the asset library and register it in the manifest.
 */
function cmdAdd(args) {
  const opts = parseArgs(args);
  const sourceFile = opts._[0];

  if (!sourceFile) {
    console.error('Usage: manage-assets add <file> --system <bodySystem> --exam <examType> --finding <name> [--variant normal|pathological] [--tags tag1,tag2] [--description "..."]');
    process.exit(1);
  }

  if (!fs.existsSync(sourceFile)) {
    console.error(`File not found: ${sourceFile}`);
    process.exit(1);
  }

  const required = ['system', 'exam', 'finding'];
  for (const key of required) {
    if (!opts[key]) {
      console.error(`Missing required flag: --${key}`);
      process.exit(1);
    }
  }

  const manifest = loadManifest();

  // Validate body system
  if (!manifest.bodySystems.includes(opts.system)) {
    console.error(`Invalid body system: "${opts.system}". Valid: ${manifest.bodySystems.join(', ')}`);
    process.exit(1);
  }

  // Validate exam type
  if (!manifest.examTypes.includes(opts.exam)) {
    console.error(`Invalid exam type: "${opts.exam}". Valid: ${manifest.examTypes.join(', ')}`);
    process.exit(1);
  }

  const ext = path.extname(sourceFile).toLowerCase();
  const assetType = getAssetType(ext);
  const mimeType = getMimeType(ext);

  if (!assetType) {
    console.error(`Unsupported file type: ${ext}`);
    console.error('Supported: .mp4, .webm, .mov, .mp3, .wav, .ogg, .png, .jpg, .jpeg, .gif, .webp, .svg');
    process.exit(1);
  }

  const variant = opts.variant || 'pathological';
  if (!manifest.variants.includes(variant)) {
    console.error(`Invalid variant: "${variant}". Valid: ${manifest.variants.join(', ')}`);
    process.exit(1);
  }

  // Generate asset ID and destination path
  const findingSlug = slugify(opts.finding);
  const typeDir = assetType === 'image' ? 'images' : assetType;
  const destFilename = `${slugify(opts.exam)}-${findingSlug}${ext}`;
  const destRelPath = `${opts.system}/${typeDir}/${destFilename}`;
  const destAbsPath = path.join(ASSETS_DIR, destRelPath);
  const assetId = `${opts.system}-${slugify(opts.exam)}-${findingSlug}-${assetType}`;

  // Check for duplicate
  if (manifest.assets[assetId]) {
    console.error(`Asset ID already exists: ${assetId}`);
    console.error(`Use "manage-assets remove ${assetId}" first if you want to replace it.`);
    process.exit(1);
  }

  // Ensure destination directory exists
  fs.mkdirSync(path.dirname(destAbsPath), { recursive: true });

  // Copy file
  fs.copyFileSync(sourceFile, destAbsPath);

  const stats = fs.statSync(destAbsPath);
  const tags = opts.tags ? opts.tags.split(',').map((t) => t.trim()) : [opts.exam, opts.system];
  const description = opts.description || `${opts.finding} — ${opts.exam} ${assetType} for ${opts.system} examination`;

  // Register in manifest
  manifest.assets[assetId] = {
    type: assetType,
    bodySystem: opts.system,
    examType: opts.exam,
    finding: opts.finding,
    variant,
    path: destRelPath,
    mimeType,
    description,
    tags,
    addedAt: new Date().toISOString(),
    fileSize: stats.size,
  };

  saveManifest(manifest);

  console.log(`\n  Asset added successfully.`);
  console.log(`  ID:       ${assetId}`);
  console.log(`  Path:     assets/${destRelPath}`);
  console.log(`  Type:     ${assetType} (${mimeType})`);
  console.log(`  Size:     ${formatBytes(stats.size)}`);
  console.log(`  System:   ${opts.system}`);
  console.log(`  Finding:  ${opts.finding}`);
  console.log(`\n  Run "manage-assets sync" to copy to frontend/public for serving.\n`);
}

/**
 * LIST — Display registered assets, optionally filtered.
 */
function cmdList(args) {
  const opts = parseArgs(args);
  const manifest = loadManifest();
  let entries = Object.entries(manifest.assets);

  if (opts.system) {
    entries = entries.filter(([, a]) => a.bodySystem === opts.system);
  }
  if (opts.type) {
    entries = entries.filter(([, a]) => a.type === opts.type);
  }
  if (opts.tag) {
    entries = entries.filter(([, a]) => a.tags.includes(opts.tag));
  }
  if (opts.exam) {
    entries = entries.filter(([, a]) => a.examType === opts.exam);
  }

  if (entries.length === 0) {
    console.log('\n  No assets found matching filters.\n');
    return;
  }

  console.log(`\n  OSPREY Asset Library — ${entries.length} asset(s)\n`);
  console.log('  ' + '-'.repeat(90));
  console.log(`  ${'ID'.padEnd(45)} ${'TYPE'.padEnd(8)} ${'SYSTEM'.padEnd(14)} ${'FINDING'.padEnd(25)}`);
  console.log('  ' + '-'.repeat(90));

  // Group by body system
  const grouped = {};
  for (const [id, asset] of entries) {
    if (!grouped[asset.bodySystem]) grouped[asset.bodySystem] = [];
    grouped[asset.bodySystem].push([id, asset]);
  }

  for (const [system, assets] of Object.entries(grouped).sort()) {
    for (const [id, asset] of assets) {
      const size = asset.fileSize ? ` (${formatBytes(asset.fileSize)})` : '';
      console.log(`  ${id.padEnd(45)} ${asset.type.padEnd(8)} ${system.padEnd(14)} ${asset.finding}${size}`);
    }
  }

  console.log('  ' + '-'.repeat(90));
  console.log();
}

/**
 * VALIDATE — Check manifest integrity (all paths exist, no orphan files).
 */
function cmdValidate() {
  const manifest = loadManifest();
  let errors = 0;
  let warnings = 0;

  console.log('\n  Validating asset library...\n');

  // Check all manifest entries point to existing files
  for (const [id, asset] of Object.entries(manifest.assets)) {
    const absPath = path.join(ASSETS_DIR, asset.path);
    if (!fs.existsSync(absPath)) {
      console.error(`  ERROR: Missing file for "${id}": ${asset.path}`);
      errors++;
    }
  }

  // Check for orphan files (files not in manifest)
  const manifestPaths = new Set(Object.values(manifest.assets).map((a) => a.path));
  const walkDir = (dir, base) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'manifest.json' || entry.name === 'manifest.schema.json') continue;
      if (entry.name.startsWith('.')) continue;
      const rel = path.join(base, entry.name);
      if (entry.isDirectory()) {
        walkDir(path.join(dir, entry.name), rel);
      } else if (getAssetType(path.extname(entry.name))) {
        if (!manifestPaths.has(rel)) {
          console.warn(`  WARNING: Orphan file not in manifest: ${rel}`);
          warnings++;
        }
      }
    }
  };
  walkDir(ASSETS_DIR, '');

  // Validate required fields
  for (const [id, asset] of Object.entries(manifest.assets)) {
    const required = ['type', 'bodySystem', 'examType', 'finding', 'path', 'mimeType'];
    for (const field of required) {
      if (!asset[field]) {
        console.error(`  ERROR: Asset "${id}" missing required field: ${field}`);
        errors++;
      }
    }
  }

  // Check case JSON references — build a set of all serving paths from manifest
  const servePaths = new Set();
  for (const asset of Object.values(manifest.assets)) {
    const filename = path.basename(asset.path);
    const subdir = asset.type === 'image' ? 'images' : asset.type;
    servePaths.add(`exam/${subdir}/${filename}`);
  }

  const casesDir = path.join(__dirname, '..', 'cases');
  if (fs.existsSync(casesDir)) {
    const caseFiles = fs.readdirSync(casesDir).filter((f) => f.endsWith('.json'));
    for (const file of caseFiles) {
      const caseData = JSON.parse(fs.readFileSync(path.join(casesDir, file), 'utf8'));
      if (caseData.physicalExam) {
        for (const [examKey, exam] of Object.entries(caseData.physicalExam)) {
          // Check videoAsset and audioAsset against known serving paths
          if (exam.videoAsset && !servePaths.has(exam.videoAsset)) {
            console.warn(`  WARNING: Case "${file}" → physicalExam.${examKey}.videoAsset "${exam.videoAsset}" — not found in asset library`);
            warnings++;
          }
          if (exam.audioAsset && !servePaths.has(exam.audioAsset)) {
            console.warn(`  WARNING: Case "${file}" → physicalExam.${examKey}.audioAsset "${exam.audioAsset}" — not found in asset library`);
            warnings++;
          }

          // Check assetRef IDs if present
          if (exam.assetRef) {
            for (const [refType, refId] of Object.entries(exam.assetRef)) {
              if (!manifest.assets[refId]) {
                console.warn(`  WARNING: Case "${file}" → physicalExam.${examKey}.assetRef.${refType} "${refId}" — not found in manifest`);
                warnings++;
              }
            }
          }
        }
      }
    }
  }

  console.log();
  if (errors === 0 && warnings === 0) {
    console.log('  All checks passed.\n');
  } else {
    console.log(`  ${errors} error(s), ${warnings} warning(s)\n`);
    if (errors > 0) process.exit(1);
  }
}

/**
 * SYNC — Copy assets from the library to frontend/public/exam for serving.
 * Creates a flat structure under public/exam/ that matches the asset paths used in case JSON.
 */
function cmdSync() {
  const manifest = loadManifest();
  const assets = Object.entries(manifest.assets);

  console.log('\n  Syncing assets to frontend/public/exam/...\n');

  // Create target directories
  fs.mkdirSync(path.join(PUBLIC_EXAM_DIR, 'audio'), { recursive: true });
  fs.mkdirSync(path.join(PUBLIC_EXAM_DIR, 'video'), { recursive: true });
  fs.mkdirSync(path.join(PUBLIC_EXAM_DIR, 'images'), { recursive: true });

  let synced = 0;
  for (const [id, asset] of assets) {
    const srcPath = path.join(ASSETS_DIR, asset.path);
    if (!fs.existsSync(srcPath)) {
      console.warn(`  SKIP: Missing source file for "${id}": ${asset.path}`);
      continue;
    }

    // Flatten into public/exam/<type>/<filename> structure
    const filename = path.basename(asset.path);
    let destSubdir;
    if (asset.type === 'video') destSubdir = 'video';
    else if (asset.type === 'audio') destSubdir = 'audio';
    else destSubdir = 'images';

    const destPath = path.join(PUBLIC_EXAM_DIR, destSubdir, filename);
    fs.copyFileSync(srcPath, destPath);
    synced++;
    console.log(`  ${id} → exam/${destSubdir}/${filename}`);
  }

  console.log(`\n  Synced ${synced} asset(s).\n`);

  // Generate a lookup file for the frontend
  const lookup = {};
  for (const [id, asset] of assets) {
    const filename = path.basename(asset.path);
    const subdir = asset.type === 'image' ? 'images' : asset.type;
    lookup[id] = {
      type: asset.type,
      bodySystem: asset.bodySystem,
      finding: asset.finding,
      servePath: `exam/${subdir}/${filename}`,
      mimeType: asset.mimeType,
    };
  }

  const lookupPath = path.join(PUBLIC_EXAM_DIR, 'asset-lookup.json');
  fs.writeFileSync(lookupPath, JSON.stringify(lookup, null, 2) + '\n');
  console.log(`  Generated exam/asset-lookup.json (${Object.keys(lookup).length} entries)\n`);
}

/**
 * INFO — Show detailed information about a single asset.
 */
function cmdInfo(args) {
  const assetId = args[0];
  if (!assetId) {
    console.error('Usage: manage-assets info <assetId>');
    process.exit(1);
  }

  const manifest = loadManifest();
  const asset = manifest.assets[assetId];

  if (!asset) {
    console.error(`Asset not found: ${assetId}`);
    console.error(`Run "manage-assets list" to see all assets.`);
    process.exit(1);
  }

  const absPath = path.join(ASSETS_DIR, asset.path);
  const exists = fs.existsSync(absPath);
  const stats = exists ? fs.statSync(absPath) : null;

  console.log(`\n  Asset: ${assetId}`);
  console.log('  ' + '-'.repeat(60));
  console.log(`  Type:         ${asset.type}`);
  console.log(`  Body System:  ${asset.bodySystem}`);
  console.log(`  Exam Type:    ${asset.examType}`);
  console.log(`  Finding:      ${asset.finding}`);
  console.log(`  Variant:      ${asset.variant}`);
  console.log(`  Path:         assets/${asset.path}`);
  console.log(`  MIME Type:    ${asset.mimeType}`);
  console.log(`  File Exists:  ${exists ? 'yes' : 'NO — MISSING'}`);
  if (stats) {
    console.log(`  File Size:    ${formatBytes(stats.size)}`);
    console.log(`  Modified:     ${stats.mtime.toISOString()}`);
  }
  console.log(`  Description:  ${asset.description}`);
  console.log(`  Tags:         ${(asset.tags || []).join(', ')}`);
  if (asset.addedAt) {
    console.log(`  Added:        ${asset.addedAt}`);
  }
  console.log();
}

/**
 * REMOVE — Unregister an asset from the manifest and optionally delete the file.
 */
function cmdRemove(args) {
  const opts = parseArgs(args);
  const assetId = opts._[0];

  if (!assetId) {
    console.error('Usage: manage-assets remove <assetId> [--delete]');
    process.exit(1);
  }

  const manifest = loadManifest();
  const asset = manifest.assets[assetId];

  if (!asset) {
    console.error(`Asset not found: ${assetId}`);
    process.exit(1);
  }

  delete manifest.assets[assetId];
  saveManifest(manifest);
  console.log(`  Removed "${assetId}" from manifest.`);

  if (opts.delete) {
    const absPath = path.join(ASSETS_DIR, asset.path);
    if (fs.existsSync(absPath)) {
      fs.unlinkSync(absPath);
      console.log(`  Deleted file: ${asset.path}`);
    }
  }

  console.log('  Run "manage-assets sync" to update frontend/public.\n');
}

// ─── Main ─────────────────────────────────────────────────

const [command, ...args] = process.argv.slice(2);

const commands = {
  add: cmdAdd,
  list: cmdList,
  validate: cmdValidate,
  sync: cmdSync,
  info: cmdInfo,
  remove: cmdRemove,
};

if (!command || !commands[command]) {
  console.log(`
  OSPREY Asset Library Manager

  Commands:
    add <file> --system <bodySystem> --exam <examType> --finding <name>
                [--variant normal|pathological] [--tags tag1,tag2] [--description "..."]
        Copy a media file into the library and register it.

    list [--system <bodySystem>] [--type video|audio|image] [--tag <tag>] [--exam <examType>]
        List registered assets with optional filters.

    validate
        Check manifest integrity: missing files, orphans, case reference mismatches.

    sync
        Copy assets to frontend/public/exam/ for serving. Generates asset-lookup.json.

    info <assetId>
        Show detailed info about a registered asset.

    remove <assetId> [--delete]
        Unregister an asset. Add --delete to also remove the file.

  Body Systems: cardiac, pulmonary, abdominal, neurological, musculoskeletal, dermatological, vitals, general
  Exam Types:   auscultation, palpation, percussion, inspection, vitals, imaging, other
  Asset Types:  video (.mp4 .webm .mov), audio (.mp3 .wav .ogg), image (.png .jpg .gif .webp .svg)

  Examples:
    manage-assets add ~/recordings/wheeze.mp3 --system pulmonary --exam auscultation --finding "Expiratory Wheeze"
    manage-assets add ~/video/palpation-rlq.mp4 --system abdominal --exam palpation --finding "RLQ Tenderness" --tags palpation,appendicitis
    manage-assets list --system cardiac
    manage-assets list --type audio
    manage-assets validate
    manage-assets sync
  `);
  process.exit(command ? 1 : 0);
}

commands[command](args);

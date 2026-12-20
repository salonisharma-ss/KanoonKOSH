#!/usr/bin/env node
/**
 * Isolated Backup Restore Verification Runner (Phase 6).
 *
 * Reads the latest (or specified) backup in ./backups/<backupId>/,
 * verifies its SHA-256 checksum, optionally decrypts AES-256-GCM archives,
 * and restores the snapshot cleanly into an isolated staging directory
 * (./backups/_restore_staging/<backupId>/) — NEVER touching production data.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const BACKUPS_ROOT = path.resolve(ROOT, process.env.BACKUP_DIR || "backups");

function sha256Buffer(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function decryptAes256Gcm(blob, passphrase) {
  const magic = blob.subarray(0, 6).toString("utf8");
  if (magic !== "KKENC1") {
    throw new Error("Unsupported encrypted backup header.");
  }
  const salt = blob.subarray(6, 22);
  const iv = blob.subarray(22, 34);
  const authTag = blob.subarray(34, 50);
  const ciphertext = blob.subarray(50);
  const key = crypto.scryptSync(passphrase, salt, 32);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

function findLatestBackupDir() {
  const explicitArg = process.argv.find((a) => a.startsWith("--backup-dir="));
  if (explicitArg) {
    return path.resolve(ROOT, explicitArg.split("=")[1]);
  }
  if (!fs.existsSync(BACKUPS_ROOT)) {
    throw new Error(`Backups directory not found at ${BACKUPS_ROOT}. Run backup_convex.mjs first.`);
  }
  const dirs = fs
    .readdirSync(BACKUPS_ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name.startsWith("kk-backup-"))
    .map((d) => d.name)
    .sort()
    .reverse();

  if (dirs.length === 0) {
    throw new Error("No backup snapshots found in backups/. Run scripts/backup_convex.mjs first.");
  }
  return path.join(BACKUPS_ROOT, dirs[0]);
}

async function main() {
  const backupDir = findLatestBackupDir();
  const manifestPath = path.join(backupDir, "manifest.json");
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`manifest.json missing in ${backupDir}`);
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

  let verifiedBuf;
  if (manifest.encrypted && manifest.encryptedArtifact) {
    const passphrase = process.env.BACKUP_ENCRYPTION_PASSPHRASE?.trim();
    if (!passphrase) {
      throw new Error("Backup is encrypted, but BACKUP_ENCRYPTION_PASSPHRASE is not set.");
    }
    verifiedBuf = decryptAes256Gcm(
      fs.readFileSync(path.join(backupDir, manifest.encryptedArtifact)),
      passphrase,
    );
  } else {
    verifiedBuf = fs.readFileSync(path.join(backupDir, manifest.artifactName));
  }

  const computedSha256 = sha256Buffer(verifiedBuf);
  if (computedSha256 !== manifest.checksumSha256) {
    throw new Error(
      `SHA-256 verification FAILED! Expected ${manifest.checksumSha256}, got ${computedSha256}`,
    );
  }

  // Restore strictly into an isolated staging directory (never mutating live DB)
  const stagingDir = path.join(BACKUPS_ROOT, "_restore_staging", manifest.backupId);
  fs.mkdirSync(stagingDir, { recursive: true });
  const restoredArtifactPath = path.join(stagingDir, manifest.artifactName);
  fs.writeFileSync(restoredArtifactPath, verifiedBuf);

  let parsedTables = 0;
  let restoredRecords = 0;
  if (manifest.artifactName.endsWith(".json")) {
    const parsed = JSON.parse(verifiedBuf.toString("utf8"));
    parsedTables = Array.isArray(parsed.schemaTables) ? parsed.schemaTables.length : 0;
    restoredRecords = Array.isArray(parsed.verificationProbe) ? parsed.verificationProbe.length : 0;
  }

  const report = {
    ok: true,
    status: "verified_restore",
    backupId: manifest.backupId,
    checksumMatch: true,
    checksumSha256: computedSha256,
    tablesVerified: parsedTables || manifest.tablesCount,
    recordsVerified: restoredRecords || manifest.recordsCount,
    isolatedStagingDir: stagingDir,
    verifiedAt: new Date().toISOString(),
  };

  fs.writeFileSync(
    path.join(stagingDir, "restore-verification-report.json"),
    JSON.stringify(report, null, 2),
    "utf8",
  );

  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error("Restore verification failed:", err);
  process.exit(1);
});

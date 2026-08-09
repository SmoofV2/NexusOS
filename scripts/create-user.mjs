#!/usr/bin/env node
// Creates (or updates the password of) a NEXUS login user directly against
// Postgres via DATABASE_URL. Run inside the app container:
//   docker compose exec app node scripts/create-user.mjs
// See SELF_HOSTING.md.
//
// Note: the password is entered in plain, visible text (no terminal
// masking) — this is a one-time local setup script, not a network-facing
// prompt. Reads prompts via readline's `line` event rather than the
// promise-based `question()` API — verified that `question()` reliably
// hangs on the second prompt when stdin is piped non-interactively (e.g.
// `docker compose exec -T`), while `line` events work correctly either way.
import crypto from "node:crypto";
import readline from "node:readline";
import { stdin, stdout } from "node:process";
import pg from "pg";

const KEY_LENGTH = 64;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, KEY_LENGTH).toString("hex");
  return `${salt}:${hash}`;
}

function collectAnswers(prompts) {
  return new Promise((resolve, reject) => {
    const rl = readline.createInterface({ input: stdin, output: stdout });
    const answers = [];

    function askNext() {
      if (answers.length === prompts.length) {
        rl.close();
        resolve(answers);
        return;
      }
      rl.question(`${prompts[answers.length]}: `, (answer) => {
        answers.push(answer);
        askNext();
      });
    }

    rl.on("close", () => {
      if (answers.length < prompts.length) reject(new Error("Eingabe abgebrochen."));
    });

    askNext();
  });
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("DATABASE_URL ist nicht gesetzt.");
    process.exit(1);
  }

  const [emailRaw, password, passwordAgain] = await collectAnswers([
    "E-Mail-Adresse",
    "Passwort (mind. 8 Zeichen)",
    "Passwort (Wiederholung)",
  ]);
  const email = emailRaw.trim();

  if (!email || !email.includes("@")) {
    console.error("Ungültige E-Mail-Adresse.");
    process.exit(1);
  }
  if (password.length < 8) {
    console.error("Das Passwort muss mindestens 8 Zeichen lang sein.");
    process.exit(1);
  }
  if (password !== passwordAgain) {
    console.error("Die Passwörter stimmen nicht überein.");
    process.exit(1);
  }

  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    const passwordHash = hashPassword(password);
    const existing = await client.query("SELECT id FROM users WHERE lower(email) = lower($1)", [email]);
    if (existing.rows[0]) {
      await client.query("UPDATE users SET password_hash = $1 WHERE id = $2", [passwordHash, existing.rows[0].id]);
      console.log(`Passwort für ${email} aktualisiert.`);
    } else {
      await client.query(
        "INSERT INTO users (id, email, password_hash) VALUES ($1, $2, $3)",
        [crypto.randomUUID(), email, passwordHash],
      );
      console.log(`Zugang für ${email} angelegt.`);
    }
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

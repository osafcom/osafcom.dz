// Creates an owner account for the Hub, or resets its password.
// Interactive: the password is typed by you and never stored in clear text.
import { drizzle } from "drizzle-orm/postgres-js";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import postgres from "postgres";
import { users } from "../lib/db/schema.ts";
import { MIN_PASSWORD_LENGTH, hashPassword } from "../lib/password.ts";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");

async function ask(question: string, hidden = false): Promise<string> {
  // For a password, readline echoes into a stream that swallows everything.
  const output = hidden ? new Writable({ write: (_chunk, _encoding, done) => done() }) : process.stdout;
  if (hidden) process.stdout.write(question);
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  const answer = await rl.question(hidden ? "" : question);
  rl.close();
  if (hidden) process.stdout.write("\n");
  // A password is kept exactly as typed, like on the sign-in form.
  return hidden ? answer : answer.trim();
}

// ADMIN_EMAIL, ADMIN_NAME and ADMIN_PASSWORD let a script run this without questions.
const email = (process.env.ADMIN_EMAIL || (await ask("E-mail: "))).toLowerCase();
const name = process.env.ADMIN_NAME || (await ask("Nom: "));
let password = process.env.ADMIN_PASSWORD;
if (!password) {
  password = await ask(`Mot de passe (${MIN_PASSWORD_LENGTH} caractères minimum): `, true);
  if ((await ask("Confirmez le mot de passe: ", true)) !== password) throw new Error("Les deux mots de passe sont différents");
}

if (!email.includes("@") || !name) throw new Error("E-mail and name are required");
if (password.length < MIN_PASSWORD_LENGTH) throw new Error(`The password needs at least ${MIN_PASSWORD_LENGTH} characters`);

const client = postgres(process.env.DATABASE_URL, { max: 1, onnotice: () => {} });
const passwordHash = await hashPassword(password);
await drizzle(client)
  .insert(users)
  .values({ email, name, passwordHash, role: "owner" })
  .onConflictDoUpdate({ target: users.email, set: { name, passwordHash, role: "owner", active: true } });
await client.end();
console.log(`Compte propriétaire prêt : ${email}`);

# Varlock `keychain()` Programmatic `load()` Hang Repro

This is a minimal reproduction for a short-lived Bun process that uses Varlock's programmatic `load()` API with a macOS `keychain(...)` resolver.

The observed issue is that the script prints its expected output, but the process may remain alive because the Varlock daemon socket is still open.

## Requirements

- macOS
- Bun
- Varlock `1.2.0`

This repro uses Varlock through the package import, not through the `varlock` CLI binary.

## Setup

Install dependencies:

```sh
bun install
```

Create a harmless dummy Keychain item used by the repro:

```sh
bun run setup:keychain
```

This creates a generic password item:

- service: `dev.varlock.repro`
- account: `example`
- value: `not-a-real-secret`

## Reproduce

Run:

```sh
bun run repro
```

On first run, macOS may ask for biometric or Keychain access for Varlock's native helper. Approve that prompt, then run the command again if needed.

Expected behavior:

```json
{
  "ok": true,
  "message": "If this line prints but the process does not exit, the repro succeeded."
}
```

Then the process should exit.

Actual behavior:

The JSON prints, but the process remains alive.

To make that easier to observe without leaving a process behind:

```sh
bun run repro:watchdog
```

If the issue reproduces, the command prints the JSON and then is terminated by the watchdog after 10 seconds.

## Diagnostics

In another terminal, find the process:

```sh
ps -axo pid,ppid,stat,etime,command | grep 'bun src/repro.ts'
```

Inspect open handles:

```sh
lsof -p <pid>
```

The hanging process may show an open Unix socket connected to Varlock's local encryption daemon socket, for example:

```text
~/.varlock/local-encrypt/daemon.sock
```

The daemon process itself is expected to remain running. The issue is that the short-lived client process appears to retain a live socket handle after `await load()` has finished resolving env values.

If the command hangs before printing JSON, macOS is probably still waiting on the first Keychain/biometric approval rather than reproducing this specific post-output hang.

## Minimal Code

```ts
import { load } from "varlock";

await load();

console.log(JSON.stringify({ ok: true }));
```

With `.env.schema`:

```env
# @required
# @sensitive
# @type=string
VARLOCK_REPRO_SECRET=keychain(service="dev.varlock.repro", account="example")
```

## Cleanup

Remove the dummy Keychain item:

```sh
security delete-generic-password -s dev.varlock.repro -a example
```

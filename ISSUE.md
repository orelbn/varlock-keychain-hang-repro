## Programmatic `load()` can leave daemon socket open after resolving `keychain(...)`

This repository is a minimal reproduction for a short-lived Bun process that uses Varlock's programmatic `load()` API with a macOS `keychain(...)` resolver.

The repro uses Varlock through the package import, not through the `varlock` CLI binary.

### Expected Behavior

After `await load()` resolves environment values and the script prints its output, the process exits normally.

### Actual Behavior

The script can print its output successfully but remain alive. Inspecting the process with `lsof` shows an open Unix socket connected to Varlock's local encryption daemon socket.

### Reproduction

```sh
bun install
bun run setup:keychain
bun run repro
```

On first run, approve any macOS Keychain or biometric prompt for Varlock's native helper, then run `bun run repro` again if needed.

The minimal program is:

```ts
import { load } from "varlock";

await load();

console.log(JSON.stringify({ ok: true }));
```

The schema contains:

```env
VARLOCK_REPRO_SECRET=keychain(service="dev.varlock.repro", account="example")
```

### Diagnostics

After the JSON output is printed, in another terminal:

```sh
ps -axo pid,ppid,stat,etime,command | grep 'bun src/repro.ts'
lsof -p <pid>
```

The client process may still have an open Unix socket connected to:

```text
~/.varlock/local-encrypt/daemon.sock
```

### Suspected Cause

`keychain(...)` resolves through Varlock's daemon client singleton. The daemon client has a cleanup method that closes the socket, but the public programmatic `load()` API does not appear to close or unref that socket after env resolution, and there does not appear to be a documented cleanup API for short-lived scripts.

### Possible Fixes

- Unref the daemon socket so it does not keep the process alive.
- Close the daemon client socket after `load()` completes resolving env values.
- Expose a public cleanup/dispose API for programmatic users.
- Return a disposable/session object from `load()`.

## Programmatic `load()` can leave daemon socket open after resolving `keychain(...)`

This repository is a minimal reproduction for a Bun script that imports a library function using Varlock's programmatic `load()` API with a macOS `keychain(...)` resolver.

The repro uses Varlock through the package import, not through the `varlock` CLI binary.

### Expected Behavior

After `await load()` resolves environment values inside the imported function and the host script prints its output, the process exits normally.

### Actual Behavior

The host script can print its output successfully but remain alive. Inspecting the process with `lsof` shows an open Unix socket connected to Varlock's local encryption daemon socket.

### Reproduction

```sh
bun install
bun run setup:keychain
bun run repro
```

On first run, approve any macOS Keychain or biometric prompt for Varlock's native helper, then run `bun run repro` again if needed.

The library function is:

```ts
import { load } from "varlock";

export async function getMessage() {
  await load();

  return { ok: true };
}
```

The host script is:

```ts
import { getMessage } from "./library";

console.log(JSON.stringify(await getMessage()));
```

The schema contains:

```env
VARLOCK_REPRO_SECRET=keychain(service="dev.varlock.repro", account="example")
```

### Diagnostics

After the JSON output is printed, in another terminal:

```sh
ps -axo pid,ppid,stat,etime,command | grep 'bun src/run-script.ts'
lsof -p <pid>
```

The host process may still have an open Unix socket connected to:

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

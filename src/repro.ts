#!/usr/bin/env bun
import { load } from "varlock";

await load();

console.log(JSON.stringify({
  ok: true,
  message: "If this line prints but the process does not exit, the repro succeeded.",
}, null, 2));

import { load } from "varlock";

export async function getMessage() {
  await load();

  return {
    ok: true,
    message: "If this line prints but the process does not exit, the repro succeeded.",
  };
}

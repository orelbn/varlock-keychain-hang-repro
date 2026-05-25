import { getMessage } from "./library";

const result = await getMessage();

console.log(JSON.stringify(result, null, 2));

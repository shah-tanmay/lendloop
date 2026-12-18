const item = $input.first().json;
const execution = item.execution ?? {};
const workflow = item.workflow ?? {};
const message = execution.error?.message || "unknown failure";
const text = `LendLoop automation failed in ${workflow.name || "unknown workflow"}: ${message}`;
console.error(text);
const alertUrl = $env.LENDLOOP_ERROR_ALERT_URL || "";
if (alertUrl) {
  const response = await fetch(alertUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text, content: text }),
  });
  if (!response.ok) throw new Error(`Error alert failed with HTTP ${response.status}`);
}
return [{ json: { alerted: Boolean(alertUrl), text } }];

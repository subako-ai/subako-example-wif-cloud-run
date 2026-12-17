# Subako Example: A Cloud Run Backend Without an API Key

A chat page on [Cloud Run](https://cloud.google.com/run) whose backend talks to [Subako](https://subako.ai) without holding an API key. The backend runs as a Google Cloud service account; it reads that account's ID token from the metadata server and trades it for a short-lived Workload token under a Subako federation rule.

The agent is defined with the [Subako Terraform Provider](https://github.com/subako-ai/terraform-provider-subako), the backend uses [`@subako-ai/sdk`](https://www.npmjs.com/package/@subako-ai/sdk), and the page is built with [`@subako-ai/assistant-ui`](https://www.npmjs.com/package/@subako-ai/assistant-ui).

## What's inside

```
main.tf                 the agent, and the federation rule that trusts the backend's service account
variables.tf            the agent's name, its model provider, the page's origin, and the service account
app/
  server.ts             the backend: creates a session and mints its token, with no API key
  Dockerfile            builds the page and runs server.ts on Cloud Run
  src/main.tsx          starts a session and mounts the chat
  src/app.tsx           <SubakoChat>
```

## Requirements

- Terraform 1.5 or later
- [Subako CLI](https://github.com/subako-ai/subako-cli)
- [Google Cloud CLI](https://cloud.google.com/sdk) and a project with billing enabled

## Usage

```sh
# 1. Sign in to Subako and pick the Workspace to deploy to
subako login --org <organization handle> --server https://api.jp.cloud.subako.ai
subako workspace use <workspace name>

# 2. Create the service account the backend runs as
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
gcloud iam service-accounts create subako-example-run
SA=subako-example-run@<project ID>.iam.gserviceaccount.com

# 3. Deploy the agent and the federation rule
terraform init
terraform apply -var "service_account_email=$SA"

# 4. Deploy the backend
gcloud run deploy subako-example --source app --region asia-northeast1 \
  --service-account "$SA" \
  --set-env-vars SUBAKO_AGENT_ID=$(terraform output -raw agent_id),SUBAKO_FEDERATION_RULE_ID=$(terraform output -raw federation_rule_id) \
  --allow-unauthenticated

# 5. Let the agent answer sessions opened from the service's URL
terraform apply -var "service_account_email=$SA" -var 'allowed_origins=["https://subako-example-....run.app"]'
```

Open the service's URL and write to the agent.

If the build in step 4 fails because the Compute Engine default service account cannot read the uploaded source, grant it `roles/run.builder`.

The backend creates the session and mints a session token for the page; the browser only holds that token. A real backend would sign the person in before doing either.

### The federation rule

`subako_federation_rule.backend` trusts the ID tokens Google issues the service account:

- `issuer` is Google's, and `audience` is the Subako server's URL, which the backend asks Google to put in the token's `aud`.
- The condition on `email` is what makes the rule yours: every Google service account gets ID tokens from the same issuer, so a rule without it would admit a workload anyone runs.
- `replay_check` is off, because Google's ID tokens carry no `jti` to check.
- `permissions` lets the backend create sessions and mint their tokens, and nothing else.

A rule cannot be edited, so changing any of these replaces it, with a new ID. Managing rules takes a signed-in user's credential (`subako login`), not an API key.

### How the backend signs in

```ts
const subako = new SubakoClient({
  baseUrl,
  workloadIdentity: { federationRuleId, identityToken: gcpIdentityToken(audience) },
});
```

`gcpIdentityToken` reads an ID token for the service account from the metadata server, with `audience` as its `aud`. The SDK sends it to `POST /oauth/token` with the rule's ID and uses the Workload token it gets back. When Subako refuses the Workload token it holds, as it does once the token expires, the SDK reads a fresh ID token and exchanges again.

Because the token comes from the metadata server, `server.ts` runs only where there is one: Cloud Run, GKE, or Compute Engine.

Every action the backend takes is recorded in the audit log under the rule's label. Disabling the rule in the Console ends the Workload tokens it issued.

### Using the US region

`model_provider_id` defaults to the "Subako" Model Provider in the Japan region. For the US region, leave out `--server` in `subako login`, look up the provider's ID with `subako model-provider list`, and pass it:

```sh
terraform apply -var 'model_provider_id=<model provider ID>'
```

Also pass `-var 'audience=https://api.us.cloud.subako.ai'`, and add `SUBAKO_BASE_URL=https://api.us.cloud.subako.ai` to `--set-env-vars`.

## Cleaning up

```sh
gcloud run services delete subako-example --region asia-northeast1
gcloud iam service-accounts delete subako-example-run@<project ID>.iam.gserviceaccount.com
terraform destroy -var "service_account_email=$SA"
```

Destroying the federation rule disables it, and the Workload tokens it issued stop working. Deleting the Agent also deletes its Sessions.

## License

Licensed under either of [Apache License, Version 2.0](LICENSE-APACHE) or [MIT license](LICENSE-MIT) at your option.

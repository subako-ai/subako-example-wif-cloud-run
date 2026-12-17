terraform {
  required_version = ">= 1.5"

  required_providers {
    subako = {
      source  = "subako-ai/subako"
      version = "~> 0.2.11"
    }
  }
}

# Uses the Subako CLI's credential and the workspace `subako workspace use`
# selected. Set SUBAKO_WORKSPACE to pin another one, and SUBAKO_TOKEN to use an
# API key instead.
provider "subako" {}

resource "subako_agent" "assistant" {
  name              = var.agent_name
  model_provider_id = var.model_provider_id

  system_prompt = <<-EOT
    You are a helpful assistant on a demo page. Answer in the language the person writes in,
    briefly and plainly.
  EOT

  model = {
    openai_responses = {
      name             = "sparrow"
      max_tokens       = 16000
      context_window   = 400000
      reasoning_effort = "low"
    }
  }

  # The page opens its session from the browser, so the agent has to allow its origin.
  allowed_origins = var.allowed_origins
}

# Trusts the ID tokens Google issues the backend's service account, so the
# backend signs in to Subako with no API key.
resource "subako_federation_rule" "backend" {
  label    = "Cloud Run example"
  issuer   = "https://accounts.google.com"
  audience = var.audience

  # Google issues ID tokens to every project's service accounts, so the rule
  # admits only this one.
  conditions = [
    {
      claim = ["email"]
      type  = "equals"
      value = var.service_account_email
    },
  ]

  # Google's ID tokens carry no `jti` for the replay check to test.
  replay_check = false

  permissions = ["session.create", "session.manage"]
}
